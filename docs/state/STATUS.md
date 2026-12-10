---
id: STATE-status
type: state
title: "STATUS"
status: current
confidence: proposed
sources: []
verified_at: n/a
updated: 2026-12-09
related: [STATE-start, STATE-backlog, STATE-delivery-plan]
---

# STATUS

**Phase: full scope built; repository prepared for GitHub, rehearsal and owner review pending (2026-12-09)**

Nothing is in production: this is a proposal. The code slice is a working demo, not a production system.

## Done

- Redis outage no longer takes the web app down (`fix(web): degrade gracefully when Redis is unavailable`): cache handler timeouts, breaker and memory write-through; flags provider and rate limiter fail safe; form last-known-good; worker keeps delivering. Verified by 12 new unit tests (`apps/web/test/redis-outage.test.ts`, `packages/feature-flags/test/flags.test.ts`) and live on the rebuilt compose stack with `docker compose stop redis`: `/` and `/productos/seguro-auto` 200, `POST /api/leads` 202, lead delivered to the mock CRM, normal behavior after `start redis`.
- Repository skeleton, `AGENTS.md`, docs tree with frontmatter, glossary, templates, ADR-0001, state layer.
  Verified by `node scripts/docs-check.mjs` (73 docs, 0 errors, 0 warnings) and a grep for em dashes in docs.
- Case analysis, reconciled with external verification of 25 vendor facts (9 high confidence, rest medium or low with reasons).
  Verified by: no verify markers left, docs:check green, ADR links added next to positions P1 to P16.
- Product, domain, team and AI, architecture, data, operations (including P0 runbook and example postmortem) and quality docs.
  Verified by docs:check (frontmatter, links, ids) and a cross-document grep for the canonical facts: three workloads, Gateway API via Application Gateway for Containers, `/server/ping` and `/api/health`, lead states and table names, 15 minute rollback and 20 minute WAF propagation, Directus MSCL and the 25 collection cap, Next.js 16.5 with `proxy`, release defaults, Service Bus deferred.
- ADRs 0001 to 0012 (0001 current, 0002 to 0012 proposed), indexed in the decisions README with links. ADR numbers cross-checked by grep.
- Mermaid validation: 21 blocks extracted and rendered with `@mermaid-js/mermaid-cli@11`; 20 valid at first pass, 1 sequence diagram fixed (semicolons in messages), all 21 valid after the fix.
- Folder README indexes refreshed and `docs:check --write-index` run.
- Foundation (2026-12-08): pnpm workspace tooling (tsconfig, eslint flat config, prettier, vitest), `docker-compose.yml` (postgres:17, redis:7, directus 12.7.0, flyway 13.12.2), Flyway V1 to V3 for the leads database, `@contactica/lead-contract` (zod schemas, `buildValidator`, idempotency helpers), and `apps/cms` (24-collection snapshot, `apply-schema`, `bootstrap`, `seed`).
  Verified by: clean slate (`docker compose down -v`), `up`, `docker compose run --rm flyway` (3 migrations, tables, view, 4 roles), `pnpm cms:apply` (snapshot applied to an empty Directus, second run reports "already up to date"), `pnpm cms:seed` (idempotent, second run creates nothing), a REST read of the home page with its four blocks through the `web-reader` static token (public and write attempts return 403), a listener on port 3000 receiving the revalidation Flow call (`{"tag":"pages"}` with the secret header), `pnpm -r test` (20 tests) and `pnpm typecheck`.
  Known gap: without a Directus license key the permission rules are collection-level only (see content model, "Implemented in the slice").
- Lead delivery worker and mock CRM (2026-12-08): `apps/lead-worker` (SKIP LOCKED claim, full-jitter backoff, dead letter, stale lock recovery, SIGTERM drain, /healthz and /readyz) and `apps/mock-crm` (failure modes), spec in `SPEC-lead-pipeline`.
  Verified by: vitest unit and integration tests against the running leads database (17 worker tests, 6 mock CRM tests), including two concurrent workers with no double delivery and an end-to-end CRM down then up delivering exactly once; typecheck, lint, and a live start of the worker (health and readiness answered, clean SIGTERM).
- Web slice (2026-12-08): `apps/web` on Next.js 16.5.1 (ISR pages from Directus with collection and item tags, product and article routes, JSON-LD, sitemap and robots, lead form and `POST /api/leads` with idempotency, honeypot, rate limit and outbox transaction, revalidate, health, draft mode, consent banner and GTM after consent, security headers, build-time redirects, Redis cache handler, standalone Dockerfile), Flyway V4 (`is_test`), blue and green on one image repository; spec in `SPEC-web-slice`.
  Verified by: 17 vitest tests (block mapping and sanitizing, lead route against the real leads database including idempotent replay and rate limit, revalidate secret, cache handler), 9 Playwright tests against `next build` and `next start` on port 3000 (hero from Directus, JSON-LD, form 202, retry reusing the Idempotency-Key, legacy redirect single hop, consent), the edge contract suite against `http://localhost:3000` (17 passed, 5 failed only because redirect targets for vida, hogar, nosotros and the PDF are not in the seed), Redis keys written by the cache handler, `pnpm -r typecheck`, `pnpm lint` and docs:check.
  Known gaps: CSP keeps `'unsafe-inline'` for scripts (no nonces on static pages), Directus images are not rendered, canonical host and GTM id are build-time values.
- Demo integration and hardening (2026-12-08): the three images build and run as uid 10001 (web 317 MB, lead-worker 195 MB, mock-crm 194 MB), compose profile `app` (web, lead-worker, mock-crm with healthchecks), root scripts `demo:up`, `demo:build`, `demo:down`, `demo`, `crm:dev`, `worker:dev`, `scripts/demo.sh` and [the demo runbook](../60-specs/demo-runbook.md); lead-worker readiness probe now `/readyz`; seed adds products `seguro-vida` and `seguro-hogar`, page `/nosotros`, article `que-cubre-un-seguro-de-hogar` and a placeholder PDF; worker integration tests delete their `site = 'test'` rows through the Flyway owner role (no DELETE for `lead_app` or `lead_worker`).
  Verified by: `docker compose --profile app down -v` then `pnpm demo:up` (all six containers healthy, about 80 s with cached images); edge-contract suite against `http://localhost:3000` served by the compose `web` container (22 of 22 passed); `bash scripts/demo.sh` end to end (9 to 10 s, all seven steps, exactly one CRM record per lead id, same `submissionId` on replay); `kubectl kustomize infra/k8s/overlays/staging` renders with `/readyz`; `pnpm -r typecheck`, `pnpm lint`, `pnpm -r test` (20 + 6 + 17 + 17 passed, `site = 'test'` rows gone afterwards), `node scripts/check-redirect-map.mjs` (11 rows OK), `pnpm e2e` (9 passed), `docs:check` and a grep for em dashes.

- Code slice (commits 33dd7ca, 22d8bbb, b43e6e8): Next.js 16.5.1 web, Directus 12.7 model (24/25 collections) with snapshot, bootstrap and seed, Flyway leads DB V1-V4, lead-worker with outbox, mock CRM. Verified by: typecheck, lint, unit tests (lead-contract 20, web 17, worker 17, mock-crm 6), web e2e 9/9, edge-contract 22/22 against the compose web container, `pnpm demo:up` from a clean `down -v`, `scripts/demo.sh` 7 steps in about 10 s.
- Infra and CI: Kustomize base + overlays (kubeconform 50 valid, 0 invalid), Bicep skeleton (bicep build 0 errors), GitHub Actions ci/release/edge-contract (actionlint 0 findings), delivery package generator (SHA256SUMS verified).
- Presentation (commit 23d2de3): 12-slide deck ES and EN as PPTX and PDF in presentation/dist/, speaker notes in PPTX, run of show. Verified by: visual review of rendered PDF pages, 12 notes slides per PPTX, traceability table in presentation/README.md (7 of 7 case asks).
- Feature flags (2026-12-09, ADR-0014, "deploy is not release"): `flags/flags.yaml` registry, `@contactica/feature-flags` (OpenFeature server SDK, `RegistryRedisProvider`, Azure App Configuration stub, fail-safe `isEnabled`), `scripts/check-flags.mjs` gate in CI, `pnpm flags:set` and `flags:list`, flags `lead-crm-delivery`, `lead-form-v2`, `third-party-tags` wired in worker and web, `/api/flags/changed` revalidation, demo step 5b, docs and `feature-flag` skill. Verified by 19 package tests, worker and web tests for both states, `check-flags` ok (and failing on an expired flag with `FLAGS_TODAY`), `bash scripts/demo.sh` end to end on rebuilt images (flag off: 202 and `pending_delivery`, flag on: delivered, one CRM record), live toggle of `lead-form-v2` changing the served form variant, and docs:check with zero errors.

- Release strategy and AI harness (2026-12-09): one blue/green release strategy first, then release classes with a per-class strategy, a class gate (`scripts/check-release-class.mjs`) and a deck matrix; ADR-0013 hub-and-spoke AI harness (`.claude/` agents, commands, skills and safety hooks); ADR-0014 feature flags (see above).
  Verified by: `docs:check` with zero errors, `check-flags` and `check-release-class` runs, rendering of the delivery package for each class, deck rebuild (PPTX and PDF, ES and EN).
- Q&A and rehearsal assets exist and are kept outside the repo (private by design). Verified by owner review of the files.
- GitHub readiness (2026-12-09): CI and release workflows made runnable on GitHub-hosted runners without cloud secrets. Fixes: unit tests no longer run the DB-dependent worker integration tests (`test:integration` added); integration and E2E jobs use `docker compose` with the same pinned images and `.env.example` as local development; added missing `cms:drift-check` script; removed the non-existent `a11y` step; Lighthouse is report-only until budgets are calibrated; `apps/cms/Dockerfile` added (the release matrix referenced a missing one); release builds, scans (Trivy), writes SBOMs and packages as an artifact, and pushes and signs only when the repository variable `REGISTRY_PREFIX` is set; edge contract is skipped until a target exists; audit blocks on critical production advisories only; README rewritten as a landing page.
  Verified by: actionlint 1.7.12 with 0 findings on the three workflows; a fresh clone of HEAD with `pnpm install --frozen-lockfile`, then `docs:check`, `check-flags`, `lint`, `typecheck`, unit tests, redirect check, delivery package dry run and `pnpm --filter @contactica/web build` all green; `pnpm test:integration` (10 and 26 tests) and `pnpm cms:drift-check` against the local stack; `docker build` of the CMS image. Not verified: a real run on GitHub (see Next).

## In progress

- Nothing. Approval of the proposed ADRs is pending the review with the client team.

## Next, in priority order

1. Owner pushes to GitHub. History was rewritten, so this is a force push: the hooks block force push by design, a human must run it (`ALLOW_FORCE_PUSH=1`).
2. Verify CI is green on GitHub (ci.yml, release.yml). Expected first-run risks: Trivy findings on base images, Lighthouse (report only), CodeQL if default setup is enabled in the repo settings.
3. Rehearsal Thursday 2026-12-10: full 30 minutes with the live demo and the recorded fallback (docs/60-specs/demo-runbook.md).
4. Open the PPTX in Keynote and PowerPoint to check fidelity (only the PDF was visually reviewed).
5. Final freeze before the presentation on Friday 2026-12-11: no changes except fixes found in rehearsal.
