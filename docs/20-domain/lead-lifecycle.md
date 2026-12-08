---
id: DOM-lead-lifecycle
type: domain
title: "Lead lifecycle"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md]
verified_at: n/a
updated: 2026-12-08
related: [DATA-leads-database, ADR-0006-lead-capture-outbox, DOM-business-rules]
---

# Lead lifecycle

A lead is a visitor's submission of a CMS-defined form. The promise (**Decision**): once the visitor sees "accepted", the lead is durably stored and will reach the CRM or a human, even if the CRM is down. Mechanism: a transactional outbox in the leads database ([ADR-0006](../90-decisions/ADR-0006-lead-capture-outbox.md)).

## States

```mermaid
stateDiagram-v2
    [*] --> received: POST arrives at route handler
    received --> rejected: validation, consent, bot or rate check fails
    received --> accepted: submission and outbox row committed
    accepted --> pending_delivery: outbox row claimable
    pending_delivery --> delivered: CRM confirms
    pending_delivery --> failed_retrying: CRM error or timeout
    failed_retrying --> pending_delivery: next_attempt_at reached
    failed_retrying --> dead_letter: attempts exhausted or permanent error
    dead_letter --> pending_delivery: operator requeue
    delivered --> [*]
    rejected --> [*]
```

`received` and `rejected` exist only in the request path (rejected requests are not stored). Persisted `lead_submission.status` values: `accepted`, `pending_delivery`, `delivered`, `failed_retrying`, `dead_letter`. In practice `accepted` and `pending_delivery` are set in the same transaction, so the first persisted value is `pending_delivery`; `accepted` is the contract name for the HTTP response.

| Transition | Triggered by | Effect |
| --- | --- | --- |
| received to accepted | Route handler, one DB transaction | Insert `lead_submission` and `lead_outbox`; commit; only then respond 202. |
| received to rejected | Route handler | Respond 4xx; nothing stored; no PII in logs. |
| pending_delivery to delivered | lead-worker | Record attempt with `crm_external_id`; set outbox `delivered`. |
| pending_delivery to failed_retrying | lead-worker | Record attempt with `error_class`; `attempts + 1`; `next_attempt_at` by bounded exponential backoff with jitter. |
| failed_retrying to dead_letter | lead-worker | After N attempts (**Assumption**: N = 8, over about 24 hours) or a permanent CRM rejection (4xx other than 429). |
| dead_letter to pending_delivery | Human operator (runbook) | Manual requeue after the cause is fixed. |

## Invariants

1. **Never acknowledge before commit.** The 202 is sent after the transaction commits; a crash before commit means the visitor sees an error and can retry.
2. **Idempotency.** A client idempotency key (header) is unique in `lead_submission`; a repeated POST returns the original result. The server-generated submission UUID is sent to the CRM as external id (**Assumption**: the CRM upserts by external id; otherwise a lookup before create).
3. **No PII in logs, traces or error messages.** Logs carry submission id, form key, outcome and error class only.
4. **A lead is never deleted by a failure.** Terminal failure is `dead_letter`, which is a state, not a deletion.
5. **Consent is bound to the lead.** `consent_text_version` and `consent_given_at` are stored with the submission (BR-02).
6. **Minimized payload.** Fields beyond what the CRM needs are not stored.

## Sequence with timeout and retry, no duplicates

```mermaid
sequenceDiagram
    participant B as Browser
    participant W as Web (route handler)
    participant D as Leads DB
    participant K as lead-worker
    participant C as CRM
    B->>W: POST form (Idempotency-Key)
    W->>W: validate schema, consent, bot check, rate limit
    W->>D: BEGIN, insert submission + outbox, COMMIT
    W-->>B: 202 accepted
    loop poll every few seconds
        K->>D: SELECT ... FOR UPDATE SKIP LOCKED
        K->>C: upsert lead (external id = submission id)
        Note over K,C: timeout, outcome unknown
        K->>D: insert attempt (timeout), schedule next_attempt_at
    end
    K->>D: later retry claims row
    K->>C: upsert lead (same external id)
    C-->>K: 200 (existing record updated, no duplicate)
    K->>D: attempt delivered, outbox delivered, submission delivered
```

The timeout case is the dangerous one: the CRM may have created the record before the connection dropped. Because the retry reuses the same external id, the CRM updates instead of duplicating. A duplicate browser POST is stopped earlier by the idempotency key.
