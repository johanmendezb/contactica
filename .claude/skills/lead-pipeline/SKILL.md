---
name: lead-pipeline
description: Use when changing lead capture, the outbox, the lead worker, CRM adapter or the lead contract (apps/lead-worker, apps/mock-crm, packages/lead-contract).
---

# Lead pipeline

## Procedure
1. Read docs/60-specs/SPEC-lead-pipeline.md, ADR-0006 (transactional outbox), docs/20-domain lead lifecycle and docs/50-data/leads-database.md.
2. Change the contract first in packages/lead-contract; consumers (web, worker, mock CRM) follow.
3. Keep invariants: lead and outbox row written in one transaction; delivery is at-least-once with an idempotency key; failures retry with backoff then dead-letter; state transitions follow the documented state machine.
4. Add tests for idempotency (same lead twice), CRM failure, CRM timeout and dead-letter handling.
5. DB shape changes go through `flyway-migration`.
6. Run locally: `pnpm stack:up`, `pnpm db:migrate`, `pnpm worker:dev`, `pnpm crm:dev`; or `pnpm demo`.

## Gate
`pnpm test` (worker, contract, CRM adapter contract test), `pnpm typecheck`, `pnpm lint`, `pnpm docs:check`.

## Never
Log PII or payloads; call a real CRM; use fixtures with real people; swallow errors silently; mark a lead delivered without the CRM acknowledgement.
