---
id: STATE-start
type: state
title: "START: bootstrap for a new chat"
status: current
confidence: proposed
sources: [AGENTS.md]
verified_at: n/a
updated: 2026-12-08
related: [STATE-status, META-index, META-maintenance]
---

# START: bootstrap for a new chat or agent

## What this project is

1. "Contactica Web Platform Modernization": a proposal for a financial-services client (never named).
2. The client runs a main portal and microsites on monolithic WordPress on Azure, hosted by an external provider.
3. Three pillars: A) migration architecture, CMS data model and SEO; B) CI/CD and quality with a provider-controlled production; C) P0 response, team distribution and AI agents.
4. Stack (locked): Next.js, Directus on PostgreSQL, Flyway, AKS, Azure Front Door + WAF, GitHub Actions, pnpm monorepo.
5. Nothing is in production. This is a proposal presented on Friday 2026-12-11.

## Reading order

1. This file.
2. [STATUS](STATUS.md)
3. [Docs index](../README.md)
4. The document for your task.

## Standing rules

- English everywhere. No em dashes.
- Stay inside the three pillars.
- No secrets in files; agents get no production credentials.
- Never use `git stash`.
- Tiered models: orchestrator plans and reviews; subagents run on pinned cheaper models.
- Run `pnpm docs:check` before and after each task.

## Lessons that cost time

- Directus Core caps collections at 25; the content model uses 24, so the cap shapes every model change (add a collection only by removing or merging another). See [content model](../50-data/content-model.md).
- Next.js on several pods keeps a cache per pod by default: it needs a shared Redis cache handler, a shared Server Actions encryption key and a deploymentId. See [rendering and caching](../40-architecture/rendering-and-caching.md).
- Azure Front Door has no built-in configuration rollback: rollback is redeploying the previous IaC version, and WAF propagation takes up to about 20 minutes. See [edge change governance](../70-operations/edge-change-governance.md).
- Keep Directus and Flyway in separate databases (content and leads): Directus owns its schema snapshot, Flyway owns the lead tables. See [ADR-0005](../90-decisions/ADR-0005-schema-ownership.md).
- Mermaid sequence diagrams treat a semicolon as a statement separator: never use it inside message text.

- Directus 12 without a license key rejects permission rows that carry a filter, field subset, validation or presets (`custom_permission_rules_enabled`, HTTP 403): published-only reads and editor versus publisher separation cannot be enforced by the CMS in the free tier. The bootstrap falls back to collection-level CRUD with a warning; the web app must filter `status = published` itself.
- Directus caches GET responses in Redis for 5 minutes by default: scripts that create then look up items see stale data. Set `CACHE_AUTO_PURGE=true` and send `Cache-Control: no-cache` from scripts. The default rate limit is 50 requests per second, so API scripts must retry on HTTP 429.
- The Directus image has no `npx`: run the CLI as `node cli.js schema snapshot` inside the container. Its healthcheck must use `127.0.0.1`, not `localhost` (busybox wget resolves IPv6 and the server listens on IPv4). Directus rejects user emails on `.example` and `.local` TLDs.
- On this machine `docker pull` hung until `credsStore: desktop` was bypassed (`DOCKER_CONFIG` pointing to a config without it). Host ports 5432 and 6379 may be taken by other projects: `POSTGRES_HOST_PORT`, `REDIS_HOST_PORT` and `DIRECTUS_HOST_PORT` are variables in `.env`.
- `docker compose build` (BuildKit) hung on "load metadata" even with a clean `DOCKER_CONFIG`, while the classic builder worked: the `demo:build` script sets `COMPOSE_DOCKER_CLI_BUILD=0 DOCKER_BUILDKIT=0`. A custom `DOCKER_CONFIG` hides the compose plugin: symlink `~/.docker/cli-plugins` (and `contexts`) into it.
- The `lead-worker` container is unfiltered: while it runs it also claims the rows the worker integration tests insert (`site = 'test'`) and delivers them to the mock CRM. The tests still pass (they filter by id), but stop it (`docker compose --profile app stop lead-worker`) for clean test timing. Port 3000 is also taken by the compose `web`: stop it before `pnpm e2e`.
- Hooks block force push to main by design (`ALLOW_FORCE_PUSH=1` is set by a human only): after a history rewrite the owner runs the force push, never an agent.
- Directus without a license key has no row-level permissions (filters, field subsets, presets are rejected): published-only reads must be enforced by the web app, and docs must not claim CMS-side enforcement.
- Feature flag toggles need cache revalidation: changing a flag only changes behavior for cached pages after `/api/flags/changed` revalidates them, so a toggle script must call it (or the page keeps serving the old variant).
- CI must not run DB-dependent tests in the static job: worker integration tests are `*.integration.test.ts` and run only through `pnpm test:integration` against the compose stack. Prove workflow changes in a fresh clone (`pnpm install --frozen-lockfile`, then the CI commands) and with actionlint before pushing.
- Redis is non-critical, and so is every dependency except the leads database: wrap each Redis call in a short timeout plus a circuit breaker, set `enableOfflineQueue: false`, and test by really stopping it (`docker compose stop redis`). The 500s came from Directus (it uses Redis for cache and rate limiter) and from the cache handler returning a miss, not from the web Redis client; the symptom hides the cause until you read the web and Directus logs. A cold pod still needs Directus, so warm the pod (render pages, post one lead) before the drill.
