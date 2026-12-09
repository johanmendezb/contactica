---
id: PROD-case-analysis
type: product
title: Case Analysis (Review Iteration 1)
status: draft
confidence: proposed
sources: [the case document provided by the client team]
verified_at: n/a
updated: 2026-12-07
related: [PROD-case-brief, ARCH-external-verification, STATE-status, STATE-open-questions]
---

# Case Analysis (Review Iteration 1)

Labels used everywhere: **Case fact** (literal case, see [Case Brief](case-brief.md)), **Assumption** (to validate with the client), **Decision** (ours, proposed, pending approval), **Verified** (external source, see ARCH-external-verification). Vendor facts cite the numbered question in the [external verification](../40-architecture/external-verification.md) (read 2026-12-07).

## 1. Understanding of the case

| Dimension | Case fact | Implication |
|---|---|---|
| Client | Financial/insurance, zero tolerance for outages | Every change must be reversible |
| Today | Portal plus several microsites on monolithic WordPress | Multi-site migration |
| Hosting | Azure managed by an external provider; no server or real-time log access; formal approvals per release | We deliver an artifact the provider applies, and need our own instruments |
| Pains | Plugins and GTM/pixels hurt CWV and ranking; slow CRM forms and changes with heavy regression | Performance and tag governance are business problems; forms must be content |
| Mandate | Plan approved for next quarter | About 12 weeks, not a rewrite |
| Pillars | A: migration, data model, SEO. B: CI/CD with a provider. C: P0 (provider WAF/CDN update, VP Marketing, 15 min updates), team of 1 Mid + 1 Junior, AI agents | Positions P1 to P16 |
| Delivery | 8 to 12 slides, 30+30 min, diagrams, no code, mixed audience, business first | Section 9 |

The P0 is triggered by the **provider's edge change**, not our code, so the edge is part of the release surface. "Zero tolerance" is a business requirement that we turn into measurable SLOs.

## 2. Facts vs assumptions vs decisions

| # | Item | Label | Note |
|---|---|---|---|
| 1 | Client is financial/insurance | Case fact | Never named in this repo |
| 2 | "Tolerancia cero a caídas" | Case fact | Business requirement; we translate it into measurable SLOs (availability, lead acceptance, recovery time), not into an absolute promise |
| 3 | Portal plus several microsites on monolithic WordPress | Case fact | Number of microsites unknown (open question) |
| 4 | Azure, provider-managed infrastructure | Case fact | Which Azure services exist today is unknown |
| 5 | No server or real-time log access for our team | Case fact | Drives P11 and P13 |
| 6 | Every production release needs formal approval | Case fact | Drives the delivery package (P10) |
| 7 | Plugins and GTM/pixels degrade CWV and SEO | Case fact | Baseline numbers not provided |
| 8 | Forms to CRM are slow to change, regression-heavy | Case fact | CRM vendor unknown |
| 9 | Plan approved for next quarter | Case fact | Roadmap bounded to about 12 weeks |
| 10 | Next.js plus headless CMS (Directus or Strapi as examples) | Case fact | Directus is our choice (P3) |
| 11 | Zero downtime during transition | Case fact | "Zero-downtime" is engineered (no planned interruption, no DNS cutover, no big bang), not promised absolutely |
| 12 | P0 occurs 2 hours after first go-live, WAF/CDN update by provider | Case fact | Trigger is provider change |
| 13 | VP Marketing demands answers; direction wants updates every 15 min | Case fact | Comms cadence is fixed by the case |
| 14 | Team is 1 Mid, 1 Junior, plus us as lead | Case fact | No other team members assumed |
| 15 | 8 to 12 slides, 30 min talk, 30 min Q&A | Case fact | 10 slides planned |
| 16 | Azure Front Door already fronts the portal | Assumption | The case says only "firewall/CDN"; we must confirm which product and who owns its config |
| 17 | Provider can manage Front Door routes as versioned IaC | Assumption | Required for P1; ask the provider |
| 18 | Provider operates, or will accept, AKS | Assumption | Else Azure Container Apps (P2 alternative) |
| 19 | CRM exposes an API or webhook we can call with an idempotency key | Assumption | CRM vendor unknown |
| 20 | Lead volume is modest (hundreds to low thousands per day) | Assumption | Basis for "no Service Bus in quarter 1" |
| 21 | Content volume is manageable for scripted migration | Assumption | Inventory needed |
| 22 | Search Console and analytics access can be granted to us | Assumption | Needed for the URL inventory |
| 23 | Read-only Application Insights access can be granted | Assumption | Contractual ask (P13) |
| 24 | Consent management and privacy regime exist | Assumption | Regulation not stated in the case; do not invent |
| 25 | GitHub is acceptable for source and CI | Assumption | Locked for our side; provider consumes the package, not the repo |
| 26 | Staging environment exists or can be created in the provider's Azure | Assumption | Needed to rehearse the package |
| 27 | Proposed SLO numbers and all positions P1 to P16 | Decision | Section 5; SLOs are for discussion, not client facts |

## 3. Requirement traceability matrix

Slide numbers refer to section 9. Docs paths are planned files under `docs/`.

| IDs | Explicit ask | Where we answer | Planned doc |
|---|---|---|---|
| A1 to A3 | Gradual migration, zero downtime, coexistence | S3, S4 | 40-architecture/edge-routing-and-coexistence.md |
| A4 to A9 | Model pages, components, products, articles, forms, settings, metadata | S5 | 50-data/directus-collections.md, 20-domain/forms.md |
| A10, A14 | Scalability; SSR/SSG/ISR per page type | S3, S5 | 40-architecture/rendering-strategy.md, 50-data/erd.md |
| A11 | Clean migration of existing content | S4, S5 | 50-data/content-migration.md |
| A12, A13, A15 to A17 | SEO impact, URL map and redirects, metadata, sitemaps, structured data | S4 | 80-quality/seo-plan.md |
| A18 | Core Web Vitals against GTM scripts | S4 | 80-quality/performance-budgets.md |
| B1 to B4 | Validate quality, schema, security, performance before handoff | S7 | 80-quality/ci-gates.md, 50-data/schema-ownership.md |
| B5, B6 | Fewer blockers and emergency rollbacks | S7 | 70-operations/delivery-package.md, release-process.md |
| C1 to C4 | P0 pressure, provider coordination, restore protocol, post-mortem | S8 | 70-operations/runbooks/p0-edge-outage.md |
| C5 to C8 | Tasks for 1 Mid and 1 Junior; AI agents, tooling, human controls | S9 | 30-team-and-ai/ (team, agents, approval policy) |
| D1 to D3 | Architecture, CI/CD and ERD diagrams | S3, S7, S5 | 40-architecture/target-architecture.md, 50-data/erd.md |
| D4 to D6 | Business first, 8 to 12 slides, 30 plus 30 minutes | S2, deck | this document, section 9 |

Traced asks: 38 (A1 to A18, B1 to B6, C1 to C8, D1 to D6).

## 4. What the case really tests (hidden criteria)

| Criterion | Evidence in the case | How we respond |
|---|---|---|
| Judgment under constraints | No server access, formal approvals, one quarter, 1 Mid + 1 Junior | Smallest architecture that works: 3 workloads plus managed Redis and PostgreSQL outside the cluster, no mesh, no broker |
| Ownership boundary with a provider | "Proveedor externo controla producción"; P0 caused by provider | We own the package, tests and external monitoring; provider owns apply and edge; contract between both (P10, P11) |
| Protecting revenue (leads) | Lead forms blocked in the P0; CRM rigidity | Outbox so no accepted lead is lost; static fallback contact path |
| Protecting SEO equity | Ranking is the stated pain | Inventory, redirect tests, same URLs, per-slice monitoring (P8) |
| Communication to a mixed audience | Business leaders, Data, Analytics, Media | Business impact first; one voice in crisis; tables over jargon |
| Delegation | 1 Mid, 1 Junior | Ownership of outcomes, not tickets (P15) |
| Controlled AI | "Total freedom" plus "human controls" | Useful agents under deterministic gates (P16) |

## 5. Key positions

| ID | Position (Decision) | Rationale | Alternative rejected | Confidence |
|---|---|---|---|---|
| P1 | **Strangler fig at the edge.** Azure Front Door stays the single public entry; path routes (host routes for microsites) send migrated paths to the Next.js origin on AKS and everything else to WordPress. Migration per route slice; each slice reversible by flipping its route back. No DNS cutover, no big bang. Requires the provider to manage routes as versioned IaC (see [ADR-0004](../90-decisions/ADR-0004-edge-coexistence-strangler-fig.md)) | Zero downtime is a property of the mechanism, not a promise; rollback is a config flip | DNS cutover per site; big-bang rewrite | High, subject to Assumption 16 and 17 |
| P2 | **AKS.** Declarative manifests rendered with immutable image digests are a provider-neutral artifact the provider can review and apply; readiness/startup probes, PodDisruptionBudgets, rolling updates for cms and lead-worker, and a blue/green switch for the web; one platform for web, CMS, lead worker; namespaces and network policies isolate the CMS admin. Minimum viable: one cluster per environment, at most 2 node pools, no mesh, no microservices, 3 workloads (web, cms, lead-worker) plus managed Redis and PostgreSQL outside the cluster. Ingress: community ingress-nginx is retired (March 2026) and Microsoft ends managed NGINX support in November 2026, so we use Gateway API, recommended via Application Gateway for Containers (WAF, Gateway API v1.6), owned and operated by the provider; the app routing Gateway API add-on (no rate limits or body-size controls) is the simpler option to compare in an ADR (Verified: see [external verification](../40-architecture/external-verification.md) Q17) (see [ADR-0003](../90-decisions/ADR-0003-runtime-aks.md)) | Fits the "package the provider applies" model | Azure Container Apps (less platform ops, revisions with traffic split), kept as fallback if the provider does not operate AKS | Medium |
| P3 | **Directus on PostgreSQL.** SQL-first: our ERD is literally the database; roles/permissions; flows for publish webhooks. Licensing: Directus v12 uses MSCL, not BSL. Free full use only under the Open Innovation Grant (fewer than 50 employees and under US $5M revenue), so a large insurer is above it; free Core is capped at 3 seats, 25 collections and 5 flows with no SSO. Decision: the client needs a commercial Directus license (Team or Enterprise), confirmed in week 1 because procurement is on the critical path; SSO needs a licensed tier. The demo repo runs within Core limits, so the content model must stay under 25 collections (design constraint) (Verified: see [external verification](../40-architecture/external-verification.md) Q2, 9). Not on the hot path: pages are pre-rendered and cached, so a CMS outage blocks editing, not the public site (see [ADR-0002](../90-decisions/ADR-0002-headless-cms-directus.md)) | Directly serves the data-modeling ask and the editor workflow | Strapi (also valid per the case); keep as fallback if licensing blocks | Medium |
| P4 | **Schema ownership.** Directus owns the content database. The schema snapshot covers the data model only (collections, fields, relations); permissions, policies and flows are promoted by a versioned bootstrap script in git, applied through the Directus API, for the demo, while Environment Sync (Directus 12.2 or later, identical versions on both sides) is evaluated with the license decision (Verified: see [external verification](../40-architecture/external-verification.md) Q3). Directus and Flyway live in SEPARATE databases because schema isolation via search path is not officially documented (Verified: see [external verification](../40-architecture/external-verification.md) Q4). Flyway owns the leads database (submissions, outbox, delivery attempts, consent records): PII isolated, different DB roles, versioned SQL, expand/contract. Never two tools on the same objects. Flyway undo is a paid feature (Verified: see [external verification](../40-architecture/external-verification.md) Q22), so forward-only migrations are our standard; rollback = deploy N-1 app compatible with the expanded schema, fix forward (see [ADR-0005](../90-decisions/ADR-0005-schema-ownership.md)) | Clear ownership removes drift; PII isolation limits blast radius | One tool for both; Flyway over Directus tables | High |
| P5 | **Lead capture with transactional outbox.** Browser, then Next.js route handler, validate (schema, consent, bot protection, rate limit), one transaction writes submission plus outbox row with idempotency key, respond "accepted", lead-worker (a small Node.js TypeScript process, own image and Deployment with 2 replicas, not Azure Service Bus) claims rows with `FOR UPDATE SKIP LOCKED`, CRM adapter with bounded exponential backoff, then delivered or dead-letter for manual review. A CRM outage never loses a lead. No Azure Service Bus in quarter 1; documented upgrade path if volume or fan-out grows ([ADR-0006](../90-decisions/ADR-0006-lead-capture-outbox.md)) | Fewest moving parts that still guarantees durability | Service Bus by default (rejected for now) | High |
| P6 | **Forms: content-configured, code-validated.** Directus stores definitions (fields from a type allowlist, labels, consent text version, CRM campaign mapping); server validates against a schema generated from the definition; no scripts or secrets in CMS. New forms ship as content, not as a deploy | Answers the stated rigidity pain without opening an injection surface | Free-form form builder with custom scripts | High |
| P7 | **Rendering per page type.** Home, product, landing: SSG/ISR with on-demand revalidation by tag triggered by a Directus flow on publish; articles ISR; search/simulators SSR only if truly request-dependent; draft mode for preview. Next.js 16.5 is current; with several pods each keeps its own cache, so ISR and `use cache` need a Redis-backed cache handler, a shared server actions encryption key and a `deploymentId`. Azure Cache for Redis is therefore in the architecture, shared by Next.js and Directus (Directus needs Redis for cache, rate limiting and websockets with more than one replica; probes use `/server/ping`, since `/server/health` needs auth) (Verified: see [external verification](../40-architecture/external-verification.md) Q8, 10, 11). Middleware is now `proxy` (Verified: see [external verification](../40-architecture/external-verification.md) Q14). A Directus outage does not take the site down (see [ADR-0007](../90-decisions/ADR-0007-rendering-strategy.md)) | Speed and resilience come from not rendering on request | SSR everywhere | High |
| P8 | **SEO protection.** Full URL inventory (WordPress crawl, sitemaps, Search Console, analytics top pages); versioned redirect map (CSV in git) tested in CI (every legacy URL returns 200 or a single permanent redirect, 301 or 308, no chains, no 404s; kept at least 12 months (Verified: see [external verification](../40-architecture/external-verification.md) Q23)); keep URLs identical where possible; canonical, Metadata API, `sitemap.ts` per site, robots and noindex on non-prod, JSON-LD (Organization, BreadcrumbList, FAQPage, Article, FinancialProduct where valid); monitor Search Console and 404s after each slice. Honest framing: a migration is a risk event; the plan aims for "neutral, then positive" through CWV gains | Protects the asset the case names | Redirect-everything approach; launching without inventory | High |
| P9 | **Third-party scripts.** Inventory with business owners (Marketing, Data, Media), remove dead tags, consent mode, load GTM off the critical path via `next/script` strategy, performance budget in CI (Lighthouse CI) plus real-user CWV; server-side tagging as a quarter-2 option: it needs a self-hosted server container, so decide after measuring tag payload; CWV targets at p75: LCP 2.5 s, INP 200 ms, CLS 0.1 (Verified: see [external verification](../40-architecture/external-verification.md) Q24, 25). Never remove a tag without owner sign-off (see [ADR-0010](../90-decisions/ADR-0010-third-party-scripts-and-consent.md)) | Tags are owned by other departments; governance, not just code | Silent tag removal | High |
| P10 | **CI/CD.** GitHub Actions validates: lint, types, unit, integration (ephemeral Postgres, Directus schema apply, Flyway migrate/validate), Playwright E2E on critical journeys, axe accessibility, Lighthouse budgets, redirect-map test, secret scan, dependency scan, SAST, image scan, SBOM, signing. Build the image ONCE, push by digest. Output a versioned delivery package: release manifest with digests, rendered Kubernetes manifests, schema snapshot, Flyway migrations, smoke tests, rollback steps, evidence report, release note. The provider applies it with its pipeline and credentials; we never hold production credentials. Staging rehearses the exact package, including rollback (see [ADR-0008](../90-decisions/ADR-0008-ci-github-actions-delivery-package.md)) | Minimizes the provider's work and our blockers; evidence replaces trust | Handing over source and asking the provider to build | High |
| P11 | **Edge changes are releases too.** The case P0 is caused by a provider WAF/CDN change. Edge config as versioned IaC with a last-known-good version; an edge contract test suite (synthetic checks of critical routes plus a test lead submission through the real edge) that we own and the provider runs after ANY edge change; external synthetic monitoring we own; change-freeze window after go-live; WAF rules in Detection mode before Prevention. Front Door Standard/Premium has no built-in config rollback, so rollback = redeploy the previous IaC version; WAF changes can take up to about 20 minutes to propagate (Verified: see [external verification](../40-architecture/external-verification.md) Q15, 16) (see [ADR-0004](../90-decisions/ADR-0004-edge-coexistence-strangler-fig.md)) | Closes the exact failure mode in the case | Relying on provider goodwill | High |
| P12 | **Release strategy.** Default strategy for the public web: blue/green with a single atomic switch inside the same AKS cluster (web-blue and web-green Deployments; green verified on an internal preview hostname before any user traffic, then the HTTPRoute backend switches from blue to green in one approved change; blue kept for the observation window, rollback is switching back in seconds; shared databases are safe through expand/contract and N-1). Directus and the lead-worker use the plain Kubernetes rolling update as a platform default, plus the strangler fig route flip at the edge for migration slices (including back to WordPress); a static fallback origin in the Front Door origin group is the last resort (multi-cloud blue/green with a shared database was rejected); see [ADR-0009](../90-decisions/ADR-0009-release-strategy-and-rollback.md), [ADR-0004](../90-decisions/ADR-0004-edge-coexistence-strangler-fig.md) and [ADR-0012](../90-decisions/ADR-0012-availability-layers.md); canary is not adopted at infrastructure level in quarter 1; the strategy is chosen by release class (standard blue/green, low-risk-patch rolling, hotfix expedited blue/green, high-uncertainty-feature dark then flag steps) and risky features get feature-level canary by flag. App rollback independent of DB rollback via expand/contract and N-1 compatibility | Matches maturity and observability we will actually have | Canary for every release | High |
| P13 | **Observability without server access.** OpenTelemetry to Application Insights with read-only access for our team, structured logs with correlation ids, no PII in logs, dashboards per golden signal plus lead pipeline (accepted rate, outbox age, dead letters), external availability tests. Minimum observability is a contractual ask to the provider | Directly answers "no real-time logs" | Waiting for the provider to export logs | High |
| P14 | **First 60 minutes** (detailed below) | See table | Ad hoc response | High |
| P15 | **Team.** Lead: architecture, CI/CD and delivery package, provider interface, lead pipeline critical path, reviews, incident technical lead. Mid: owns content rendering and migration end to end (Directus to Next.js data layer, page builder rendering, WordPress migration scripts, redirect map). Junior: block component library, SEO metadata and accessibility checks, migration validation reports, pairing on risky parts. Delegation is ownership of outcomes. Weekly provider sync. ADRs and docs keep knowledge out of one head | Clear ownership scales a 3-person team | Task tickets without ownership | Medium |
| P16 | **AI agents.** Workflow of this very repo: `AGENTS.md` entry point plus docs as context; orchestrator plans and reviews; builder/reviewer/verifier subagents on pinned cheaper models with measurable success criteria. AI code review in PRs as advisory (never sole approver); content migration agent (WordPress export to Directus mapping, human sampling of N% of items); SEO audit agent over crawl plus Lighthouse output; test generation from acceptance criteria; incident comms drafting agent with read-only telemetry via MCP; optional in-product alt-text and metadata suggestions that editors approve. Controls: no production credentials, read-only MCPs, PII redaction, versioned agent rules, human approval for merge and anything touching production; deterministic CI gates decide, not the model (see [ADR-0011](../90-decisions/ADR-0011-ai-agents-human-approval.md)) | Productivity without moving accountability | Autonomous agents with write access | Medium |

### P14 detail: the first 60 minutes

| Window | Actions | Output |
|---|---|---|
| 0 to 5 min | Declare P0. Name roles: Incident Commander, Tech Lead, Provider Liaison, Comms Owner, Business Verification. Open a single bridge. Ask the provider to freeze edge changes | Roles named, bridge open, freeze requested |
| 5 to 15 min | Scope with our external synthetics and telemetry; correlate with the provider change log; first stakeholder update with facts only | Update 1 (facts, no ETA) |
| 15 to 30 min | Recovery: the edge rollback must be requested by minute 15 at the latest (redeploy of the previous IaC version, or switch the offending WAF rule to Detection), because the trigger is the provider change. WAF propagation can take up to ~20 minutes, so expect effect only late in this window. Lead continuity: static fallback contact path | Rollback requested (by min 15) and propagating; fallback live |
| 30 to 45 min | Re-verify through the real edge path until propagation completes (do not call recovery early), test lead end to end, outbox drained | Evidence of recovery |
| 45 to 60 min | Stabilize, keep incident open for observation, recovery update | Update with recovery facts; post-mortem scheduled |

Rules: communication every 15 minutes even with no news, never an invented ETA. Pressure handling: one voice to the VP Marketing (Comms Owner); engineers stay shielded on the bridge. Post-mortem within 48 to 72 hours: blameless, timeline, impact (leads delayed vs lost: the outbox protects only requests that reached our origin; leads blocked at the WAF never reached us, and we say so), trigger vs contributing factors vs root cause, corrective actions with owners and dates (mandatory edge contract tests, change-freeze, joint change calendar).

```mermaid
flowchart LR
  U[Visitor] --> FD[Azure Front Door + WAF]
  FD -->|migrated paths| N[Next.js on AKS]
  FD -->|everything else| W[WordPress origin]
  N --> C[(Directus + Postgres content)]
  N --> L[(Leads DB, Flyway)]
  L --> K[lead-worker] --> CRM[CRM adapter]
```

```mermaid
stateDiagram-v2
  [*] --> received
  received --> accepted: validated
  accepted --> pending_delivery: outbox row written
  pending_delivery --> delivered: CRM ok
  pending_delivery --> failed_retrying: CRM error
  failed_retrying --> delivered: retry ok
  failed_retrying --> dead_letter: retries exhausted
```

## 6. Challenges to the ideation

| Item | Change | Why |
|---|---|---|
| Service Bus by default | Cut for quarter 1 | Outbox plus worker is durable and simpler; upgrade path documented |
| Kubernetes complexity | Bounded to 3 workloads, no mesh, at most 2 node pools | Team of 3 cannot afford platform sprawl |
| Canary | Cut | Needs per-route traffic volume, automated analysis tooling and several traffic steps the provider would approve one by one; single-switch blue/green first |
| Absolute zero-downtime promise | Reframed as SLOs | Provider-controlled edge makes absolutes dishonest |
| Flyway as rollback | Corrected | Forward-only; rollback is N-1 app on expanded schema |
| Flyway on Directus tables | Forbidden | Two tools on the same objects causes drift |
| SLO numbers | Proposed for discussion, not asserted | No client baseline; categories only (availability, lead acceptance, time to detect and restore) |

## 7. Risks

Top six that could invalidate the architecture: R2 (no route IaC, breaks P1), R3 (no AKS), R4 (Directus MSCL licensing), no read-only telemetry (P13 reduces to external checks), a CRM without idempotent API (P5), and an incomplete URL inventory (P8).

| # | Risk | Prob. | Impact | Owner | Mitigation | Residual |
|---|---|---|---|---|---|---|
| R1 | Provider edge change breaks site again | Medium | High | Lead plus provider liaison | Edge IaC, contract tests, change-freeze, joint calendar | Medium |
| R2 | Provider lacks IaC for routes | Medium | High | Lead | Make it a contractual ask; fallback is documented manual runbook with checks | Medium |
| R3 | AKS not operated by provider | Medium | High | Lead | Container Apps alternative with same package shape | Low |
| R4 | Directus MSCL license: client above Grant thresholds, Core caps (3 seats, 25 collections, 5 flows, no SSO) too small; procurement delay | High | High | Lead | Confirm commercial license in week 1; demo within Core limits; Strapi fallback | Medium |
| R5 | SEO loss after a slice | Medium | High | Mid | Inventory, redirect CI test, same URLs, per-slice monitoring | Low to medium |
| R6 | Tag removal breaks marketing attribution | Medium | Medium | Lead plus Marketing/Data | Owner sign-off per tag, consent mode | Low |
| R7 | CRM outage or duplicate leads | Medium | High | Lead | Outbox, idempotency key, dead-letter review | Low |
| R8 | Leads blocked at WAF never reach us | Low | High | Lead plus provider | Contract tests with real submission, external synthetics, WAF Detection first | Medium |
| R9 | ISR inconsistent across pods | Medium | Medium | Mid | Redis cache handler, shared encryption key and deploymentId, test on staging with 2+ replicas | Low |
| R15 | Ingress choice: ingress-nginx retired, managed NGINX unsupported after Nov 2026 | Medium | Medium | Lead plus provider | Gateway API via Application Gateway for Containers, provider-owned, ADR | Low |
| R16 | Front Door has no built-in rollback; WAF propagation ~20 min | Medium | High | Lead plus provider | Edge IaC with last-known-good, rollback requested by min 15, Detection first | Medium |
| R10 | Schema or permission drift between Directus and prod (snapshot excludes permissions and flows) | Low | High | Lead | Diff in CI, versioned bootstrap script, separate databases, drift check | Low |
| R11 | Team of 3 overloaded, key-person risk | High | Medium | Lead | ADRs, pairing, strict scope, slice cadence | Medium |
| R12 | No staging that mirrors prod | Medium | High | Lead plus provider | Request staging; rehearse package there | Medium |
| R13 | AI agent leaks data or ships bad code | Low | High | Lead | Read-only MCPs, PII redaction, human merge approval, CI gates | Low |
| R14 | Quarter scope too large | Medium | Medium | Lead | Slice order by value, lead pipeline first, defer microsites | Medium |

## 8. Open questions for the client (top 12)

Full text, with assumptions, in [Open Questions](../state/OPEN-QUESTIONS.md).

| # | Question | Assume until answered |
|---|---|---|
| 1 | Directus MSCL: is a commercial license (Team or Enterprise, SSO) acceptable, and how fast can procurement close? | Yes, confirmed in week 1 |
| 2 | Can the provider manage Front Door routes as versioned IaC with a last-known-good version? | Yes |
| 3 | Does the provider operate AKS, with Gateway API (Application Gateway for Containers) and managed Redis? | Yes; else Container Apps |
| 4 | Which CDN/WAF product and mode (Detection or Prevention) is in place today? | Front Door + WAF in Prevention |
| 5 | Which CRM, and does it support idempotent lead creation? | API with idempotency key or dedupe field |
| 6 | Can we get read-only Application Insights and Search Console access? | Yes |
| 7 | Is there a staging environment that mirrors production? | Can be created |
| 8 | How many microsites, and what is the content volume? | 3 to 6 sites, tens of thousands of items at most |
| 9 | Release approval flow and lead time? | About one week |
| 10 | Current CWV, traffic and lead volume baselines? | Unknown; we baseline in week 1 |
| 11 | Who owns each tag and pixel? | Marketing, Data, Media |
| 12 | Consent, privacy and data-residency requirements for leads? | Standard consent, EU or regional Azure |
| 12 | Which Front Door tier is in place (classic or Standard/Premium)? Classic retires 2027-03-31 | Standard/Premium |

## 9. Recommended deck outline

| # | Slide | Min | Message |
|---|---|---|---|
| 1 | Title and agenda | 1 | Business first, then architecture, then operations |
| 2 | Business problem and what success looks like | 3 | Revenue, SEO, speed of change; SLOs and outcomes |
| 3 | Target architecture (diagram) | 3 | Edge, Next.js, Directus, lead pipeline, provider boundary |
| 4 | Coexistence, migration slices, SEO protection | 3 | Per-slice reversible route flips; honest SEO risk |
| 5 | Content model ERD | 2 | Pages, blocks, products, articles, forms, settings, SEO |
| 6 | Lead capture that never loses a lead | 2 | Outbox, worker, states |
| 7 | CI/CD and delivery package (diagram) plus live demo | 5 | Evidence-based handoff; 3.5 min repo walkthrough |
| 8 | P0: first 60 minutes and post-mortem | 4 | Roles, comms cadence, rollback, edge contract tests |
| 9 | Team and AI agents with human controls | 3 | Ownership model, agents, gates |
| 10 | Quarter roadmap and decisions we need from you | 2 | Asks to the client and provider |

Total 28 minutes plus 2 minutes buffer.

**Demo placement.** After the CI/CD diagram on slide 7: the repo walkthrough (AGENTS.md, docs tree, CI workflow, delivery package manifest) proves the handoff pillar, precedes the P0 story that references those artifacts, and bridges to the AI workflow on slide 9.

## 10. Decision log

All decisions are proposed, pending approval. Rationale and alternatives are in section 5.

| ID | Decision | Confidence |
|---|---|---|
| D-01 | Strangler fig at Front Door (P1) | High |
| D-02 | AKS, 3 workloads plus managed Redis and PostgreSQL, Gateway API ingress (P2, P7) | Medium |
| D-03 | Directus on PostgreSQL (P3); commercial license to confirm in week 1, demo within Core limits | Medium |
| D-04 | Directus snapshot owns content data model; permissions and flows via versioned bootstrap script, Environment Sync evaluated (P4) | High |
| D-05 | Flyway owns a separate leads database, forward-only (P4) | High |
| D-06 | Transactional outbox plus worker (P5) | High |
| D-07 | Content-configured, code-validated forms (P6) | High |
| D-08 | SSG/ISR with tag revalidation (P7) | High |
| D-09 | Versioned redirect map tested in CI (P8) | High |
| D-10 | Tag governance with owner sign-off (P9) | High |
| D-11 | Single build, digest-pinned delivery package; no prod credentials (P10) | High |
| D-12 | Edge as versioned release with contract tests (P11) | High |
| D-13 | Blue/green single switch as the default for web releases (strategy chosen by release class), Kubernetes rolling for cms and lead-worker, edge route flip for migration slices, no canary (P12, ADR-0009, ADR-0012) | High |
| D-14 | Read-only observability via OpenTelemetry and Application Insights (P13) | High |
| D-15 | Incident roles and 15 minute cadence (P14) | High |
| D-16 | Ownership-based team model (P15) | Medium |
| D-17 | AI agents advisory, deterministic gates decide (P16) | Medium |
| D-18 | SLOs as discussion proposals, not promises | Medium |

## 11. The 5 most consequential decisions

1. **D-01 Strangler fig at Front Door:** zero downtime and per-slice reversibility come from the mechanism.
2. **D-06 Outbox plus worker:** a CRM outage never loses an accepted lead.
3. **D-11 Digest-pinned delivery package, no production credentials:** the handoff the provider can apply and audit.
4. **D-12 Edge changes treated as releases with our contract tests:** addresses the actual cause of the P0.
5. **D-04 and D-05 Schema ownership split (Directus snapshot vs Flyway):** no two tools on the same objects, PII isolated.
