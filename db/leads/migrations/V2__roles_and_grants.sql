-- V2: runtime roles and least-privilege grants.
-- Locally the roles are created by db/init/01-init.sh with passwords from the environment.
-- In staging and production the provider creates the login roles (passwords never in git); the
-- guarded blocks below create them as NOLOGIN only if missing so this migration never fails
-- and never sets a password. GRANT is idempotent, so re-running on an existing role is safe.
-- Expand/contract: a new permission is an additive GRANT; removing one is a later contract step.

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'lead_app') THEN
    CREATE ROLE lead_app NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'lead_worker') THEN
    CREATE ROLE lead_worker NOLOGIN;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO lead_app, lead_worker;

-- lead_app (Next.js route handler): insert submission and outbox in one transaction, and look a
-- submission up by idempotency key for the replay response. Column-level SELECT keeps payload
-- (PII) unreadable by the web tier. No update, no delete.
GRANT INSERT ON lead_submission, lead_outbox TO lead_app;
GRANT SELECT (id, status, idempotency_key) ON lead_submission TO lead_app;

-- lead_worker: claim and update outbox rows, record attempts, move submission status.
GRANT SELECT ON lead_submission TO lead_worker;
GRANT UPDATE (status) ON lead_submission TO lead_worker;
GRANT SELECT, UPDATE ON lead_outbox TO lead_worker;
GRANT SELECT, INSERT ON lead_delivery_attempt TO lead_worker;
