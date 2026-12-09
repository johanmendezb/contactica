---
id: SPEC-demo-runbook
type: spec
title: "Demo runbook: one command, seven steps"
status: current
confidence: verified-code
sources: [scripts/demo.sh, docker-compose.yml, package.json, apps/lead-worker/README.md, docs/60-specs/SPEC-lead-pipeline.md, docs/60-specs/SPEC-web-slice.md]
verified_at: 22d8bbb
updated: 2026-12-09
related: [ARCH-feature-flags, ADR-0014-feature-flags, SPEC-lead-pipeline, SPEC-web-slice, OPS-delivery-package]
---

# Demo runbook: one command, seven steps

**Decision**: the live demo is a single script (`scripts/demo.sh`, run with `pnpm demo`) against the local stack started by `pnpm demo:up`. The headings it prints are in Spanish because the audience is Spanish-speaking; everything else in the repo is English. The story: the page renders from the CMS, a lead is accepted and delivered, the CRM goes down and the visitor is unaffected, the CRM returns and the queue drains without duplicates, a retried request is idempotent, and the delivery package is shown.

## Before the demo

```bash
# Docker pulls hang on this machine unless the credential helper is bypassed (see START.md).
export DOCKER_CONFIG=<dir with config.json containing {"auths":{}}, plus symlinks to ~/.docker/cli-plugins and ~/.docker/contexts>
pnpm demo:up     # about 80 s with cached images: postgres, redis, directus, flyway migrate, cms apply, seed, build, app profile
curl -s localhost:3000/api/health          # web ready (leads database up)
curl -s localhost:4020/readyz              # worker ready
```

`pnpm demo:up` works from a clean `docker compose down -v` (verified: empty volumes, then Directus schema, seed, migrations and the three application containers, all healthy). The image build uses the classic builder (`COMPOSE_DOCKER_CLI_BUILD=0 DOCKER_BUILDKIT=0`, script `demo:build`) because BuildKit hung resolving base-image metadata on this machine.

Leave the mock CRM page open at <http://localhost:4010/> (refreshes every 2 s). The compose file sets `WORKER_BACKOFF_BASE_MS=2000` and `WORKER_BACKOFF_CAP_MS=8000` for the worker, so a failed delivery retries within seconds (production default: 5 s base, 10 min cap).

## Run

```bash
pnpm demo          # same as: bash scripts/demo.sh   (about 18 s end to end, including the flag step)
```

Total time measured: 9 to 10 s before step 5b, about 18 s with it. Expected output (condensed, ids vary, rehearsed 2026-12-08):

```text
== 1. La pagina se renderiza desde el CMS (Directus) ==
<title>Seguros para ti y tu familia</title>
== 2. Un visitante envia el formulario: respuesta 202 inmediata ==
{"submissionId":"32bcba9d-5072-42ff-9b0a-ae62d241bb33"} (HTTP 202)
== 3. El worker entrega el lead al CRM (outbox: delivered) ==
   lead   | lead_state |  outbox   | attempts | last_error 
 32bcba9d | delivered  | delivered |        1 | 
Leads en el CRM con este id: 1
== 4. El CRM se cae: el visitante igual recibe 202, el outbox reintenta ==
{"mode":"down"}
{"submissionId":"ce3bf548-f5c7-4bd6-8ae3-7bda309989d9"} (HTTP 202)
   lead   |   lead_state    | outbox  | attempts | last_error 
 ce3bf548 | failed_retrying | pending |        1 | http_503
Leads en el CRM con este id: 0
== 5. El CRM vuelve: el worker drena la cola, entregado y sin duplicados ==
{"mode":"none"}
   lead   | lead_state |  outbox   | attempts | last_error 
 ce3bf548 | delivered  | delivered |        2 | 
 attempt_no |  outcome  | error_class | crm_response_code 
          1 | crm_error | http_503    |               503
          2 | success   |             |               201
Leads en el CRM con este id: 1
== 5b. Apagar la entrega al CRM sin desplegar (feature flag lead-crm-delivery) ==
lead-crm-delivery -> off (effective within about 1 second, no restart)
{"submissionId":"d2aaa98c-2ce6-4b23-8252-8cfd444e21d4"} (HTTP 202)
   lead   |    lead_state    | outbox  | attempts | last_error 
 d2aaa98c | pending_delivery | pending |        0 | 
Leads en el CRM con este id: 0
pending_delivery: OK (nada se pierde)
lead-crm-delivery -> on (effective within about 1 second, no restart)
 d2aaa98c | delivered  | delivered |        1 | 
Flag encendido: el backlog se drena solo. Leads en el CRM con este id: 1
== 6. Reenvio con la misma Idempotency-Key: mismo id, sigue habiendo un solo registro ==
{"submissionId":"ce3bf548-f5c7-4bd6-8ae3-7bda309989d9"} (HTTP 202)
Mismo submissionId: OK
Leads en el CRM con este id: 1
== 7. Paquete de entrega para el proveedor (digests de ejemplo) ==
delivery package ready: dist/demo-delivery/2026.12.11-1 (50 files, k8s rendered: true)
2026.12.11-1/RELEASE-NOTE.md
2026.12.11-1/ROLLBACK.md
2026.12.11-1/SHA256SUMS
2026.12.11-1/evidence
2026.12.11-1/flyway
2026.12.11-1/k8s
2026.12.11-1/release.json
Demo completa en 9 s
```

## What each step proves

| Step | Shows | Evidence |
| --- | --- | --- |
| 1 | The page is rendered from Directus content | `<title>` comes from `seo_metadata` |
| 2 | The form answers 202 before any CRM call | HTTP 202 and a `submissionId` |
| 3 | Transactional outbox plus worker delivery | `outbox = delivered`, attempts 1, one CRM record |
| 4 | The CRM outage does not reach the visitor | HTTP 202 while `lead_state = failed_retrying`, `last_error = http_503` |
| 5 | Recovery without duplicates | attempts `crm_error 503` then `success 201`, exactly one CRM record |
| 5b | Deploy is not release: the CRM delivery kill switch works without a deploy | flag OFF gives HTTP 202 and `pending_delivery` with zero CRM records; flag ON drains it to `delivered`, one record (ADR-0014) |
| 6 | Idempotency | same key gives the same `submissionId` and still one CRM record |
| 7 | Provider-agnostic delivery package | release tree with `release.json`, `k8s`, `flyway`, `evidence` (digests are fake placeholders) |

## Manual variants (if asked live)

```bash
KEY=$CRM_API_KEY
curl -s -X POST localhost:4010/__admin/mode -H "authorization: Bearer $KEY" -d '{"mode":"slow"}'   # 8 s answer, longer than the 5 s worker timeout
docker compose exec -T postgres psql -U postgres -d leads -c "SELECT * FROM lead_dead_letter"
docker compose logs -f lead-worker    # JSON logs with submissionId as correlation id
```

Feature flags by hand (local only, Redis override, no restart):

```bash
pnpm flags:list                                # registry defaults, overrides, effective value
pnpm flags:set lead-crm-delivery off           # worker pauses, leads keep being accepted
pnpm flags:set lead-form-v2 on                 # two-step form, pages revalidated through /api/flags/changed
pnpm flags:set lead-crm-delivery default       # remove the override
```

## Fallback plan if Docker fails live

1. Try `pnpm demo:down && pnpm demo:up` once (about 80 s). If images are missing and a pull hangs, check `DOCKER_CONFIG` as above.
2. If Docker stays down, skip the live run. The unit tests of the mock CRM and the worker backoff need no database (`pnpm --filter @contactica/mock-crm test`).
3. Show the recorded terminal output (next section) and the CI gates and delivery package from the repository (`docs/70-operations/delivery-package.md`).
4. Say plainly that the run is a recording of the rehearsal of 2026-12-08, and offer to replay it later.

## Pre-recorded terminal output

The block under "Run" is the recorded output of the rehearsal. The raw run is reproducible with `bash scripts/demo.sh`; to refresh the recording, run it again and paste the condensed result (at most 40 lines) over the block.

## Edge-contract result on the running stack

`BASE_URL=http://localhost:3000 EXPECT_ENV=nonprod pnpm --dir tests/edge-contract exec playwright test` gives 22 of 22 passed on the compose `web` service (2026-12-08). The five redirect targets that were missing now exist in the seed (products `seguro-vida` and `seguro-hogar`, page `/nosotros`, article `que-cubre-un-seguro-de-hogar`) and a placeholder PDF is served from `apps/web/public/documentos/folleto-auto.pdf`.
