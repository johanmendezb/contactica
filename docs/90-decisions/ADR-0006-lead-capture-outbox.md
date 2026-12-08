---
id: ADR-0006-lead-capture-outbox
type: decision
title: "Lead capture with a transactional outbox"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md]
verified_at: n/a
updated: 2026-12-08
related: [DOM-lead-lifecycle, DATA-leads-database, ADR-0005-schema-ownership]
---

# ADR-0006: Lead capture with a transactional outbox

Status: proposed.

## Context
- Lead forms feed a CRM and are business critical; the client has zero tolerance for outages (**Case fact**). The CRM vendor and its API behavior are unknown (**Assumption**: it can upsert by external id).
- A CRM outage or timeout must not lose a lead or create duplicates.
- Team is one Mid and one Junior plus a lead: few moving parts matter.
- Volume is unknown (**Assumption**: low to moderate, one CRM consumer).

## Decision
1. The route handler validates (schema from the form definition, consent version, bot protection, rate limit), then in one transaction inserts `lead_submission` and `lead_outbox` with a unique idempotency key. Only after commit does it answer 202.
2. `lead-worker` (Node.js TypeScript, same monorepo, own image, Deployment with 2 replicas) polls `lead_outbox` every few seconds with `SELECT ... FOR UPDATE SKIP LOCKED LIMIT n`, calls the CRM adapter, writes every try to `lead_delivery_attempt`, applies bounded exponential backoff with jitter via `next_attempt_at`, and moves rows to `dead_letter` after N attempts or a permanent rejection.
3. The submission UUID is the CRM external id so retries do not duplicate.
4. No PII in logs; payload minimized; dead letters are reviewed by a human via a runbook and view.
5. Service Bus is not used in quarter 1. It is the recorded upgrade path.

### Deferred upgrade path: Azure Service Bus
Adopt when any trigger is met:
- **T1**: more than one consumer of a lead (CRM plus data warehouse plus marketing automation), needing fan-out.
- **T2**: sustained volume where polling and row locking on PostgreSQL show measurable contention (for example claim query latency or backlog age breaching an agreed SLO).
- **T3**: need for scheduled or delayed delivery across services, or cross-service ordering and dead-letter tooling beyond one table.
- **T4**: a second producer outside the web app that must publish leads.
Migration shape: keep the outbox table; the worker publishes outbox rows to a Service Bus queue or topic instead of calling the CRM, and consumers call the CRM. The write path and the lifecycle do not change.

## Alternatives considered
| Option | Why rejected now |
| --- | --- |
| Call the CRM synchronously from the route handler | A CRM outage or slow response loses leads or blocks visitors; breaks the durability promise. |
| Service Bus by default | Adds a managed service, identities, networking and a dual-write problem (DB and bus) that the outbox solves anyway; no second consumer yet. |
| In-process retry or a queue in Redis | Not durable across restarts without extra guarantees; Redis is a cache here. |
| CMS (Directus) as the lead store and integrator | Mixes PII with editor access, no row-lock worker model, spends the collection cap. |
| Client-side direct post to CRM | Exposes CRM credentials and removes validation, consent and idempotency control. |

## Consequences
- Positive: a lead is durable once acknowledged; few moving parts; testable with a fake CRM (timeouts, 5xx, duplicates).
- Negative: we own retry, backoff and dead-letter behavior; delivery is at least once, so duplicate safety depends on the CRM honoring external ids (to validate; otherwise lookup before create); added latency of seconds to the CRM.
- Follow-ups: alert on oldest pending age and dead-letter count; runbook for requeue; validate CRM idempotency in week 1; revisit triggers T1 to T4 each quarter.
