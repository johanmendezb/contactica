---
id: ARCH-availability
type: architecture
title: "Availability and zero downtime"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-09
related: [ARCH-target-architecture, ARCH-edge-routing, ADR-0012-availability-layers, ADR-0009-release-strategy-and-rollback]
---

# Availability and zero downtime

Zero downtime is built in layers inside one cloud, not promised by a single mechanism (Decision, [ADR-0012](../90-decisions/ADR-0012-availability-layers.md)).

## The five layers

1. **Migration:** strangler fig at Front Door, per slice, reversible by route flip ([edge routing](edge-routing-and-coexistence.md)).
2. **Releases:** blue/green with a single atomic switch inside AKS as the default for web releases, with the strategy chosen by release class (below); Directus and the lead-worker use the Kubernetes rolling default.
3. **Infrastructure failure:** AKS over 3 availability zones, zone-redundant PostgreSQL HA (failover 60 to 120 seconds, no data loss; Verified: external verification Q19), zone-redundant Redis, Front Door health probes.
4. **Last resort:** static fallback origin in Blob as a lower-priority origin of the same group.
5. **Rejected:** multi-cloud blue/green (below).

## Failure to layer

| Failure | Layer that absorbs it | User impact | Recovery |
| --- | --- | --- | --- |
| Bad web release | 2 (blue stays up) | None to brief | Switch backend back to blue, seconds |
| Bad migrated slice | 1 | Slice-specific | Route flip to WordPress via IaC, minutes |
| Pod or node crash | 3 (replicas, PDB) | None | Kubernetes reschedules |
| Zone outage | 3 | Possible seconds of errors | Other zones serve; DB failover 1 to 2 minutes |
| AKS origin down | 4 | Static pages only; leads via phone or WhatsApp | Front Door fails back when probes pass |
| Directus down | 3 plus caching | Published pages keep serving; no editing | Restart or rollback cms ([rendering](rendering-and-caching.md)) |
| CRM down | Outbox | None visible; lead delayed | Worker retries, dead letter reviewed |
| Front Door or WAF misconfiguration | None of the above; edge governance | Possible full outage | Redeploy last-known-good IaC, up to about 20 minutes for WAF |

Layer 4 does not help when the edge itself fails, which is the case P0; that risk is handled by edge change governance and contract tests (Decision D-12).

## Dependency failure matrix

Decision: only the leads PostgreSQL database is on the critical path of lead acceptance. Every other dependency degrades the experience, never the 202. Verified locally on the compose stack (2026-12-10, `docker compose stop redis`) unless stated.

| Dependency | Effect on pages | Effect on lead acceptance | Effect on delivery to the CRM | Verified how |
|---|---|---|---|---|
| Redis | Warm pods keep serving: the cache handler writes through to a per-process map and every Redis call has a 300 ms timeout plus a 5 s circuit breaker. A cold pod needs Directus to render. | None: the rate limiter falls back to an in-memory window; the form definition has a last-known-good copy. | None: the worker reads flags with the registry default (`lead-crm-delivery` is on). | Live: `/` and `/productos/seguro-auto` 200, `POST /api/leads` 202, lead delivered to the mock CRM; unit tests in `apps/web/test/redis-outage.test.ts` and `packages/feature-flags/test/flags.test.ts`. |
| Directus (CMS) | Cached pages and fetch results keep serving (ISR, stale on failure); an uncached render returns an error page. Note: the local Directus uses Redis for its own cache and rate limiter and answers 500 while Redis is down, so a cold pod without Redis cannot render. | A warm pod validates against the last-known-good form definition; a cold pod answers 503 with `Retry-After`. | None (the outbox holds the payload). | Live (Redis-down run above shows the Directus 500 root cause); code in `apps/web/src/lib/content.ts`. |
| Leads database | Pages unaffected (they do not read it). | Lead requests answer 503 with `Retry-After`: the 202 is only sent after the transaction commits. | Paused: the worker retries its claim; nothing is lost because nothing was acknowledged. | Route test `apps/web/test/leads-route.test.ts` (store failure path). |
| CRM | Unaffected. | Unaffected (leads wait in the outbox). | Retries with backoff, then dead letter after the max attempts; replay by runbook. | Worker unit and integration tests, demo script step with CRM mode `fail`. |
| Flags provider (Redis locally, Azure App Configuration in production) | Registry defaults apply and one warning is logged per flag. | Unaffected. | The worker keeps running on the registry default. | Unit tests (hanging and failing provider return defaults, no repeated calls inside the cache window). |
| Front Door or WAF | Full outage from the visitor side (the origin is unreachable). | Same. | Unaffected: the worker pulls from the database. | Assumption: provider-run drill; handled by edge change governance (D-12). |

## Blue/green inside AKS

- Two Deployments, `web-blue` and `web-green`; the production HTTPRoute has a single backendRef to the active color.
- Green is deployed and verified on an internal preview hostname (separate HTTPRoute) with smoke tests and edge contract tests before any user traffic.
- The release is one atomic switch of the backend from blue to green, approved once. No weights, no percentage steps.
- Blue stays up through the observation window (for example 60 minutes); rollback is switching the backend back (seconds, no redeploy). Then blue is scaled to zero.
- Both colors share the same databases, so migrations follow expand/contract and every release is N-1 compatible: version N works with the schema of N-1 and N+1 writers.

## Default strategy and release classes

| Criterion | Rolling (web) | Blue/green single switch (chosen) | Canary (not adopted) |
| --- | --- | --- | --- |
| User exposure before verification | Yes, users hit new pods as they roll | None: verified on the preview host first | A share of users, by design |
| Rollback speed | Another rollout, minutes under load | Switch back, seconds | Fast once analysis flags it |
| Provider steps per release | One apply | One switch (plus the deploy of green) | Several traffic steps, each approved |
| Audit events | One | Two (switch, and if needed switch back) | One per step plus rollbacks |
| Extra cost | None | Duplicate web pods during the window only | Tooling plus partial duplication |
| Telemetry needed | Basic | Smoke tests and basic health signals | Per-route volume and automated analysis (for example Argo Rollouts or Flagger) |

Decision: blue/green with a single switch is the default. Canary at the infrastructure level is a future option only if traffic and telemetry maturity justify it ([ADR-0009](../90-decisions/ADR-0009-release-strategy-and-rollback.md)). Directus and the lead-worker use the plain Kubernetes rolling update (`maxUnavailable: 0`, probes, PodDisruptionBudget, graceful shutdown): it is a platform default for workloads off the public request path, not a second release strategy.

### Release class matrix

The strategy is chosen by the release class declared in the delivery package and approved in the change request ([ADR-0009](../90-decisions/ADR-0009-release-strategy-and-rollback.md), [release process](../70-operations/release-process.md)):

| Class | Examples | Strategy | Rollback | Provider steps |
| --- | --- | --- | --- | --- |
| `standard` (default) | New feature, dependency upgrade | Blue/green single switch, verified via the preview hostname before traffic | Switch back to blue, seconds | 1 change |
| `low-risk-patch` | Copy or style change, minor dependency patch. No schema change, no flag change, no behavior change, proven by gates (contract tests unchanged, no migration files, no `flags.yaml` diff) | Rolling update of the active color (`maxUnavailable: 0`, `maxSurge: 25%`) | `kubectl rollout undo`, minutes | 1 change, cheaper and faster |
| `hotfix` | Fix during a P0 or P1 | Expedited blue/green: smoke tests on the preview host only, short observation window | Switch back to blue, seconds (in case the fix is wrong) | 1 change with emergency approval |
| `high-uncertainty-feature` | New quote simulator, wallet or payment integration | Blue/green deploy with the feature OFF (dark), then progressive exposure by feature flag: internal users, 5%, 25%, 100% (OpenFeature targeting, App Configuration percentage filter) | Turn the flag off, no deploy | 0 to progress: we control exposure |
| `schema-change` | Add or rename a column | Expand/contract across releases, each release `standard` | Deploy the N-1 compatible version | Per class |
| `edge-change` (provider) | WAF or CDN rule | Detection mode first, plus edge contract tests | Redeploy the previous IaC version | Provider |
| `cms-worker` | Any change to Directus or the lead-worker | Rolling update (platform default) | `kubectl rollout undo` | 1 change |

Feature-level canary (flag percentages) gives progressive exposure that we control, per feature and audited. Infrastructure canary (weighted traffic split) stays not adopted in quarter 1: every percentage step would be a provider change and approval. Adoption criteria for later: sustained traffic per route, mature telemetry and automated analysis (Argo Rollouts or Flagger).

## Probes

| Workload | Readiness | Liveness | Note |
| --- | --- | --- | --- |
| web | `/api/health` checks that the process can serve and reach required config | Same path, shallow only | Readiness must not fail on a CRM outage; it never calls the CRM |
| cms | `/server/ping` | `/server/ping` | `/server/health` needs authentication (Verified: external verification Q8) |
| lead-worker | Process-level heartbeat | Same | No HTTP port required |

## Rejected: multi-cloud blue/green

Rejected because: a shared database on a third provider remains a single point of failure; every query pays cross-provider latency; egress adds cost; a second security and compliance perimeter is added for a financial client; and the case already shows one provider is a coordination bottleneck, so two would worsen it. Multi-region active/passive in Azure is the quarter 2 option only if the agreed SLO or RTO requires it.

## Proposed SLIs and SLOs (proposal for discussion)

Targets are illustrative starting points, not client commitments (Assumption: the client has stated no SLA).

| SLI | Measure | Illustrative starting point |
| --- | --- | --- |
| Critical route availability | Successful external synthetic checks on home, product, form | 99.9% monthly |
| Lead acceptance success rate | Accepted submissions over valid submissions | 99.95% |
| Outbox age p95 | Time from accepted to delivered | Under 5 minutes |
| Core Web Vitals p75 | LCP, INP, CLS from field data | LCP 2.5 s, INP 200 ms, CLS 0.1 (Verified: external verification Q25) |
