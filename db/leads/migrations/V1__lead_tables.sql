-- V1: lead capture tables (transactional outbox). Owner: Flyway. Forward-only: there is no undo.
-- Expand/contract: later changes must be additive (nullable columns, new tables, NOT VALID checks)
-- so the previous application version (N-1) keeps working against the new schema.
-- See docs/50-data/leads-database.md and docs/50-data/schema-ownership.md.

CREATE TABLE lead_submission (
  id                   uuid PRIMARY KEY,
  site                 text        NOT NULL,
  form_key             text        NOT NULL,
  form_version         integer     NOT NULL,
  payload              jsonb       NOT NULL,   -- minimized; sensitive values encrypted by the app
  consent_text_version integer     NOT NULL,
  consent_given_at     timestamptz NOT NULL,
  idempotency_key      text        NOT NULL,
  source_url           text,
  utm                  jsonb,
  created_at           timestamptz NOT NULL DEFAULT now(),
  status               text        NOT NULL,
  CONSTRAINT lead_submission_idempotency_key_uq UNIQUE (idempotency_key),
  -- 'received' and 'rejected' exist only in the request path and are never stored.
  CONSTRAINT lead_submission_status_chk CHECK (
    status IN ('accepted', 'pending_delivery', 'delivered', 'failed_retrying', 'dead_letter')
  )
);

CREATE TABLE lead_outbox (
  submission_id   uuid PRIMARY KEY REFERENCES lead_submission (id),
  status          text        NOT NULL DEFAULT 'pending',
  attempts        integer     NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_error      text,          -- error class and code only, never PII
  locked_by       text,
  locked_at       timestamptz,
  CONSTRAINT lead_outbox_status_chk CHECK (status IN ('pending', 'in_flight', 'delivered', 'dead_letter'))
);

CREATE TABLE lead_delivery_attempt (
  submission_id     uuid        NOT NULL REFERENCES lead_submission (id),
  attempt_no        integer     NOT NULL,
  started_at        timestamptz NOT NULL,
  finished_at       timestamptz,
  outcome           text        NOT NULL,
  crm_response_code integer,
  crm_external_id   text,
  error_class       text,
  PRIMARY KEY (submission_id, attempt_no),
  CONSTRAINT lead_delivery_attempt_outcome_chk CHECK (outcome IN ('success', 'timeout', 'crm_error', 'rejected'))
);

-- Partial index: the worker scans only claimable rows, which stay few even when delivered rows pile up.
-- Claim: SELECT ... WHERE status = 'pending' AND next_attempt_at <= now() ORDER BY next_attempt_at
--        LIMIT n FOR UPDATE SKIP LOCKED
CREATE INDEX lead_outbox_claim_idx ON lead_outbox (next_attempt_at) WHERE status = 'pending';
-- Find rows whose worker died; reclaim after a lock timeout.
CREATE INDEX lead_outbox_stuck_idx ON lead_outbox (locked_at) WHERE status = 'in_flight';
-- Retention purge and reporting.
CREATE INDEX lead_submission_created_idx ON lead_submission (created_at);
