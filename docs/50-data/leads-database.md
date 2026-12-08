---
id: DATA-leads-database
type: data
title: "Leads database"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md]
verified_at: n/a
updated: 2026-12-08
related: [DOM-lead-lifecycle, ADR-0006-lead-capture-outbox, DATA-schema-ownership, DATA-erd]
---

# Leads database

Separate PostgreSQL database, owned by Flyway, holding PII. DDL below is illustrative of the first migration (`V1`). Lifecycle in [lead lifecycle](../20-domain/lead-lifecycle.md).

**Payload is minimized: fields beyond what the CRM needs are not stored.** Sensitive fields inside `payload` (email, phone, national id if ever collected) are encrypted at the application layer before insert (**Assumption**: field-level encryption with a key held in Azure Key Vault; the client's data classification may require more). The columns used for lookup (`id`, `idempotency_key`, `status`) never hold PII.

## Tables

```sql
CREATE TABLE lead_submission (
  id                   uuid PRIMARY KEY,
  site                 text        NOT NULL,
  form_key             text        NOT NULL,
  form_version         integer     NOT NULL,
  payload              jsonb       NOT NULL,   -- minimized; sensitive values encrypted
  consent_text_version integer     NOT NULL,
  consent_given_at     timestamptz NOT NULL,
  idempotency_key      text        NOT NULL UNIQUE,
  source_url           text,
  utm                  jsonb,
  created_at           timestamptz NOT NULL DEFAULT now(),
  status               text        NOT NULL
    CHECK (status IN ('pending_delivery','delivered','failed_retrying','dead_letter'))
);

CREATE TABLE lead_outbox (
  submission_id   uuid PRIMARY KEY REFERENCES lead_submission(id),
  status          text        NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','in_flight','delivered','dead_letter')),
  attempts        integer     NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_error      text,        -- error class and code only, never PII
  locked_by       text,
  locked_at       timestamptz
);

CREATE TABLE lead_delivery_attempt (
  submission_id     uuid        NOT NULL REFERENCES lead_submission(id),
  attempt_no        integer     NOT NULL,
  started_at        timestamptz NOT NULL,
  finished_at       timestamptz,
  outcome           text        NOT NULL CHECK (outcome IN ('success','timeout','crm_error','rejected')),
  crm_response_code integer,
  crm_external_id   text,
  error_class       text,
  PRIMARY KEY (submission_id, attempt_no)
);
```

The submission and outbox rows are inserted in one transaction. Dead letter is a status, plus a view for operators:

```sql
CREATE VIEW lead_dead_letter AS
SELECT s.id, s.site, s.form_key, s.created_at, o.attempts, o.last_error
FROM lead_submission s JOIN lead_outbox o ON o.submission_id = s.id
WHERE o.status = 'dead_letter';   -- no payload column: no PII in the operator view
```

## Indexes

| Index | Purpose |
| --- | --- |
| `UNIQUE (idempotency_key)` | Duplicate POSTs resolve to the original submission. |
| `CREATE INDEX lead_outbox_claim_idx ON lead_outbox (next_attempt_at) WHERE status = 'pending';` | Partial index: the worker scans only claimable rows, which stay few even when delivered rows grow. |
| `CREATE INDEX lead_outbox_stuck_idx ON lead_outbox (locked_at) WHERE status = 'in_flight';` | Find rows whose worker died; reclaim after a lock timeout. |
| `CREATE INDEX lead_submission_created_idx ON lead_submission (created_at);` | Retention purge and reporting. |

Claim query used by the worker: `SELECT ... FROM lead_outbox WHERE status='pending' AND next_attempt_at <= now() ORDER BY next_attempt_at LIMIT n FOR UPDATE SKIP LOCKED`, safe with two replicas.

## Roles and grants

| Role | Used by | Grants |
| --- | --- | --- |
| `flyway_migrator` | Migration Job | DDL on the leads schema; not used at runtime. |
| `app_writer` | Next.js route handler | `INSERT` on `lead_submission` and `lead_outbox` only; `SELECT` of `id` and `status` by `idempotency_key` through a function for the idempotent replay response. No update, no delete. |
| `lead_worker` | lead-worker | `SELECT` on `lead_submission`; `SELECT, UPDATE` on `lead_outbox`; `INSERT` on `lead_delivery_attempt`; `UPDATE (status)` on `lead_submission`. No delete. |
| `analyst_ro` | Reporting | `SELECT` on a masked view `lead_submission_masked` (id, site, form_key, status, created_at, utm; payload excluded or masked). No access to base tables. |
| `purge_job` | Retention job | `DELETE` on the three tables, run on a schedule. |

## Retention and purge (Assumption)

Not a client fact. Proposed, to be validated with the client's legal and data protection owners: delivered leads purged 24 months after `created_at`; dead letters 90 days after resolution; delivery attempts with their submission; the `consent_text_version` and timestamp are kept with a hashed lead reference if proof of consent must outlive the lead (open point). Purge runs as a scheduled job, logs counts only, never row contents.

## Implemented in the slice

**Verified** by running Flyway 13.12.2 against Postgres 17 (2026-12-08): `db/leads/migrations/V1` to `V3`. Names differ from the proposal above: the migration role is `flyway` (owner of the database), the web role is `lead_app`, the worker role is `lead_worker`; `analyst_ro` and `purge_job` are not built. `lead_app` reads `id`, `status`, `idempotency_key` through column-level `SELECT` instead of a function. `lead_submission.status` also allows `accepted`, which the lifecycle lists as persisted. V2 creates the two roles as `NOLOGIN` only when missing, so production roles created by the provider keep their own login and password.
- `V4__is_test_flag.sql` (2026-12-08) adds `lead_submission.is_test boolean NOT NULL DEFAULT false`, set by the web tier when the `X-Synthetic-Test` header is present (see [web slice](../60-specs/SPEC-web-slice.md)). Additive and N-1 safe.
