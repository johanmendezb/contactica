# lead-worker and mock CRM

`@contactica/lead-worker` drains the `lead_outbox` table of the leads database and delivers each lead to the CRM.
`@contactica/mock-crm` is the CRM stand-in with failure injection. Design and states: `docs/60-specs/SPEC-lead-pipeline.md`.

## Run locally

The stack (postgres with the leads database migrated) must be up, and `.env` filled from `.env.example`.

```bash
set -a; . ./.env; set +a
pnpm --filter @contactica/mock-crm --filter @contactica/lead-worker build
node apps/mock-crm/dist/index.js &                      # port 4010
WORKER_BACKOFF_BASE_MS=2000 node apps/lead-worker/dist/index.js &   # health on 4020, 2 s backoff base for the demo
curl -s localhost:4020/healthz; curl -s localhost:4020/readyz
```

## Demo (3 to 4 minutes)

Keep the mock CRM page open at <http://localhost:4010/> (it refreshes every 2 s).

```bash
KEY=$CRM_API_KEY   # from .env

# 1. Happy path: submit, 202, the lead appears on the CRM page within one poll.
curl -s -X POST http://localhost:3000/api/leads \
  -H 'content-type: application/json' -H "Idempotency-Key: $(uuidgen)" \
  -d '{"formId":"contact","full_name":"Demo Person","email":"demo@example.invalid","phone":"+10000000000","product_interest":"seguro-auto","consent":true,"consentVersion":"v1","website":""}'

# 2. CRM down: the visitor still gets 202, the outbox shows failed_retrying.
curl -s -X POST localhost:4010/__admin/mode -H "authorization: Bearer $KEY" -d '{"mode":"down"}'
# ...submit the same curl as above with a new Idempotency-Key...
psql "$WORKER_DATABASE_URL" -c "SELECT o.submission_id, o.status, s.status AS lead_state, o.attempts, o.last_error, o.next_attempt_at FROM lead_outbox o JOIN lead_submission s ON s.id = o.submission_id ORDER BY s.created_at DESC LIMIT 5"

# 3. CRM back: the worker drains, delivered, no duplicate (version stays 1 on the CRM page).
curl -s -X POST localhost:4010/__admin/mode -H "authorization: Bearer $KEY" -d '{"mode":"none"}'
watch -n1 'psql "$WORKER_DATABASE_URL" -c "SELECT submission_id, attempt_no, outcome, error_class FROM lead_delivery_attempt ORDER BY started_at DESC LIMIT 8"'
curl -s localhost:4010/leads -H "authorization: Bearer $KEY"        # list as JSON
curl -s localhost:4010/__admin/mode -H "authorization: Bearer $KEY" # current mode
```

Other modes: `slow` (8 s response, longer than the worker 5 s timeout: shows the "timeout, outcome unknown" case, the retry updates the same record) and `flaky` (50% 500).
Dead-letter view for operators: `psql "$WORKER_DATABASE_URL" -c "SELECT * FROM lead_dead_letter"`.

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `WORKER_DATABASE_URL` | required | leads database, role `lead_worker` |
| `CRM_BASE_URL`, `CRM_API_KEY` | `http://localhost:4010`, required | CRM endpoint and bearer key |
| `WORKER_POLL_MS` | 2000 | sleep between ticks when idle |
| `WORKER_BATCH` | 10 | rows claimed per tick |
| `WORKER_MAX_ATTEMPTS` | 8 | attempts before `dead_letter` |
| `WORKER_BACKOFF_BASE_MS` / `WORKER_BACKOFF_CAP_MS` | 5000 / 600000 | backoff base and cap |
| `WORKER_CRM_TIMEOUT_MS` | 5000 | per-request CRM timeout |
| `WORKER_LOCK_TIMEOUT_MS` | 300000 | an `in_flight` row older than this is reclaimable |
| `WORKER_HEALTH_PORT` | 4020 | `/healthz` (liveness) and `/readyz` (database) |

Mock CRM: `CRM_API_KEY` (required), `MOCK_CRM_PORT` (4010), `MOCK_CRM_FAILURE_MODE` (none), `MOCK_CRM_SLOW_MS` (8000).

## Tests

```bash
pnpm --filter @contactica/lead-worker --filter @contactica/mock-crm typecheck test
```

The integration tests need the running leads database (connection strings are read from `.env`). They insert rows with
`site = 'test'` through the `lead_app` role and restrict each tick to their own ids, so real leads are never touched. A global setup deletes those rows before and after the run using the Flyway (owner) role from `.env`.
Docker images: `docker build -f apps/lead-worker/Dockerfile -t contactica-lead-worker .` (same for `apps/mock-crm`), from the repo root.
