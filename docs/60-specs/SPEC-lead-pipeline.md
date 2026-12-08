---
id: SPEC-lead-pipeline
type: spec
title: "Lead delivery pipeline: worker and mock CRM"
status: draft
confidence: verified-code
sources: [apps/lead-worker, apps/mock-crm, db/leads/migrations, docs/20-domain/lead-lifecycle.md, docs/90-decisions/ADR-0006-lead-capture-outbox.md]
verified_at: 92ad30b
updated: 2026-12-08
related: [DOM-lead-lifecycle, DATA-leads-database, ADR-0006-lead-capture-outbox]
---

# Lead delivery pipeline: worker and mock CRM

**Decision**: the delivery half of the transactional outbox is implemented as `apps/lead-worker` (Node, TypeScript, `pg`) with a CRM stand-in in `apps/mock-crm` (`node:http`). The web tier only inserts; this worker is the only component that talks to the CRM. Demo commands: `apps/lead-worker/README.md`.

## What is implemented

- **Claim**: one short transaction runs `UPDATE lead_outbox SET status='in_flight', locked_by, locked_at ... WHERE submission_id IN (SELECT ... WHERE (status='pending' AND next_attempt_at <= now()) OR (status='in_flight' AND locked_at < now() - lock timeout) ORDER BY next_attempt_at LIMIT n FOR UPDATE SKIP LOCKED)`. Committing releases the row locks; the `in_flight` flag keeps the claim. The CRM call happens outside any transaction.
- **Deliver**: `CrmAdapter.upsertLead` (port). `HttpCrmAdapter` sends `PUT /leads/{submissionId}` with a bearer key and a 5 s timeout. The submission id is the CRM external id, so a retry after an unknown outcome updates the same record.
- **Record**: attempt row, outbox row and submission row change in one transaction, guarded by `status = 'in_flight' AND locked_by = me`. A worker that lost its lock (stale reclaim) writes nothing.
- **Backoff**: `delay = uniform(0, min(cap, base * 2^(attempt-1)))` (full jitter), default base 5 s and cap 10 min.
- **Stale lock recovery**: rows `in_flight` longer than `WORKER_LOCK_TIMEOUT_MS` (default 5 min) are claimable again.
- **Shutdown**: SIGTERM stops claiming, waits for the in-flight tick, closes health server and pool, exits 0.
- **Health**: `/healthz` always 200 while the process runs; `/readyz` runs `SELECT 1` (503 if the database is unreachable). Port 4020.
- **Logs**: JSON lines with `submissionId` as correlation id, attempt number, state and error class. Payload and CRM response bodies are never logged.

## States and transitions as coded

| From | Event | To (outbox / submission) |
| --- | --- | --- |
| `pending` / `pending_delivery` or `failed_retrying` | claimed (due) | `in_flight` / unchanged |
| `in_flight` | CRM 2xx | `delivered` / `delivered` (attempt `success`) |
| `in_flight` | timeout, network error, 5xx, 429, attempts < max | `pending` with future `next_attempt_at` / `failed_retrying` (attempt `timeout` or `crm_error`) |
| `in_flight` | other 4xx | `dead_letter` / `dead_letter` immediately (attempt `rejected`) |
| `in_flight` | retryable failure and attempts reach `WORKER_MAX_ATTEMPTS` | `dead_letter` / `dead_letter` |
| `in_flight` older than lock timeout | reclaimed by any worker | `in_flight` (new owner) |
| `dead_letter` | operator requeue | not implemented here (runbook, manual update to `pending` and `pending_delivery`) |

`lead_outbox.last_error` and `lead_delivery_attempt.error_class` hold classes only: `timeout`, `network`, `http_<status>`, `missing_submission`.

## Mock CRM

`PUT /leads/:externalId` (idempotent upsert, 201 created or 200 updated, version counter), `GET /leads`, `GET/POST /__admin/mode`, `GET /` (HTML, refresh 2 s), `GET /healthz`. Everything except `/` and `/healthz` requires `Authorization: Bearer $CRM_API_KEY`. Modes: `none`, `down` (503), `slow` (stores, then answers after 8 s), `flaky` (50% 500). In-memory store.

## Verification

`pnpm --filter @contactica/lead-worker --filter @contactica/mock-crm typecheck test`: unit tests (backoff bounds, jitter, cap, error classification) and integration tests against the real leads database (success, retry, timeout, dead letter after max attempts, permanent 4xx, 429, 20 leads claimed by two concurrent workers with each delivered once, stale lock recovery with zombie result discarded) plus end-to-end tests with the real mock CRM server (down, then up: delivered once, store count 1; slow timeout then retry: still one record, version 2).

## Deviations and notes

- **Attempt counter**: `lead_outbox.attempts` is set to the attempt number when the attempt finishes; an attempt that never finished (worker crash) is not counted.
- **Requeue** from `dead_letter` is an operator action and has no code yet.
- **Readiness**: the Kubernetes base probes `/readyz` (database reachable) for readiness and `/healthz` for startup and liveness: a database outage takes the pod out of rotation without restarting it (**Decision**, 2026-12-08).
- **Test isolation**: `claimBatch` takes an optional `onlyIds` filter used only by tests, because they share a database with real data. The roles have no DELETE; the test setup (`apps/lead-worker/test/global-setup.ts`) removes the `site = 'test'` rows before and after the run through the schema owner role (Flyway), never through `lead_app` or `lead_worker`.
- **Concurrency inside one worker**: the batch is delivered in parallel (`Promise.all`), bounded by `WORKER_BATCH`.
