---
id: ARCH-external-verification
type: research
title: External Verification of Platform Facts (Directus, Next.js, Azure, Flyway, SEO)
status: current
confidence: verified-source
sources:
  - https://github.com/directus/directus/releases
  - https://directus.com/license
  - https://directus.com/resources/directus-v12-license-change
  - https://directus.com/resources/1000-license-keys-granted
  - https://directus.com/pricing
  - https://directus.com/docs/tutorials/migration/promoting-changes-between-environments-in-directus
  - https://directus.com/docs/guides/environment-sync
  - https://directus.com/docs/configuration/healthcheck
  - https://directus.com/docs/configuration/auth-sso
  - https://directus.com/docs/configuration/synchronization
  - https://nextjs.org/blog/next-16-5
  - https://nextjs.org/docs/app/guides/self-hosting
  - https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheHandlers
  - https://nextjs.org/docs/app/getting-started/caching
  - https://nextjs.org/docs/app/guides/draft-mode
  - https://nextjs.org/docs/app/api-reference/file-conventions/proxy
  - https://nextjs.org/docs/app/api-reference/config/next-config-js/redirects
  - https://learn.microsoft.com/azure/aks/concepts-network-ingress
  - https://learn.microsoft.com/azure/aks/app-routing-gateway-api
  - https://learn.microsoft.com/azure/application-gateway/for-containers/overview
  - https://learn.microsoft.com/en-us/azure/frontdoor/classic-retirement-faq
  - https://learn.microsoft.com/en-us/azure/web-application-firewall/afds/waf-faq
  - https://learn.microsoft.com/en-us/azure/container-apps/traffic-splitting
  - https://documentation.red-gate.com/flyway/reference/commands
  - https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes
  - https://web.dev/articles/vitals
verified_at: n/a
updated: 2026-12-07
related: [PROD-case-analysis]
---

# External Verification of Platform Facts

## How to read this

This file records what official vendor documentation says today (2026-12-07) about the 25 platform questions the design depends on. Each answer has a short answer, the implication for our design, the source URLs, and a confidence level (high, medium, low). Every claim here is labelled "Verified" in the sense of the documentation convention: it comes from the cited page, read on 2026-12-07. Pages that were last updated more than 12 months before today are flagged "STALE". Where a fact could not be confirmed on an official page, the answer says "Not verified" and states what was found instead. Nothing here is a client fact; client-specific numbers (revenue, headcount) remain assumptions to validate with the client.

## Directus

### 1. Current stable version and release date

Short answer: The latest release on the GitHub releases page is v12.7.0, published 18 Nov (the page shows no year; v12.0.0 is dated mid-2026 by secondary sources, so the year is inferred as 2026). Recent releases: v12.6.1 (04 Nov), v12.6.0 (27 Oct), v12.5.1 (23 Oct), v12.5.0 (07 Oct). The GitHub page marks v12.7.0 as "Latest".
Implication: Pin the Directus image to an exact 12.x tag, because environment sync and schema diff require identical versions on both sides (see 3).
Sources: https://github.com/directus/directus/releases
Confidence: medium (year not printed on the page).

### 2. License and commercial terms

Short answer: Directus v12 is NOT under BSL 1.1 any more. It uses the Monospace Sustainable Core License (MSCL-1.0-GPL), a source-available license derived from the Fair Core License; each version converts to GPL-3.0 four years after release. The old BSL threshold was US $5M total finances. Today: the "Open Innovation Grant" gives free use with no feature limits to organizations with fewer than 50 employees and under US $5M annual revenue; a free "Core" tier has hard limits (3 user seats, 25 collections, 5 flows, no SSO); "Team" lists 10 SSO seats, 50 collections, 20 flows; "Enterprise" is custom and adds SAML/OIDC SSO, unlimited flows, offline mode, SCIM, custom LLM and optional premium support. The only stated restriction in the license is "competing use" (selling a product that directly competes with Directus); hosting Directus and building products on it are allowed. Paid and Grant users need a license key; Core needs none. Pricing page figures are internally inconsistent (Team $588 vs $499 per month billed yearly). Not verified: audit-log retention by tier and support SLA by tier (the pricing page does not mention them).
Implication: The client is an enterprise (revenue and headcount unknown, assumption), so it is above the Grant thresholds; an unlicensed Core install with 3 seats and 25 collections is likely too small for a page-builder data model plus editors, so a Team or Enterprise license decision is an early blocker.
Sources: https://directus.com/license ; https://directus.com/resources/directus-v12-license-change ; https://directus.com/resources/1000-license-keys-granted ; https://directus.com/pricing
Confidence: medium (license identity high; tier limits taken from a pricing page with a visible discrepancy).

### 3. Schema migration: snapshot, diff, apply

Short answer: CLI: `npx directus schema snapshot ./snapshot.yaml` and `npx directus schema apply ./snapshot.yaml` (with `--yes` for CI and `--dry-run` to preview), as described in the CLI docs (the CLI page itself could not be re-fetched today, the flags come from the documentation search summary). REST: `GET /schema/snapshot` (scopable with `includeCollections` or `excludeCollections`), `POST /schema/diff` (default `mode=mirror` marks target-only items for deletion, `mode=merge` is additive), `POST /schema/apply` (204 on success, admin only). The diff rejects a different Directus version or database vendor unless `force=true`, and the diff carries a hash so it must be regenerated if the target changed. The snapshot covers the data model (collections, fields, relations); the migration tutorial does not say it includes permissions, roles, policies or flows. Directus v12 adds "Environment Sync" (CLI `directus-cli`, alias `d6s`: `d6s sync pull --from`, `d6s sync diff --to`, `d6s sync push --to`) which syncs schema plus roles, policies, permissions, flows, dashboards, panels, settings, presets, folders and translations as JSON files kept in git; it requires Directus 12.2.0 or later, the same exact version and database vendor on both instances, and an admin token; record content is not synced; deletions only in mirror mode. Its beta or stable status is not stated on the page (Not verified).
Implication: Promote dev to staging to prod with Environment Sync files in git (reviewed in pull requests, diff in CI, push by the provider), and keep the schema snapshot as the data-model-only fallback.
Sources: https://directus.com/docs/tutorials/migration/promoting-changes-between-environments-in-directus ; https://directus.com/docs/guides/environment-sync ; https://docs.directus.io/reference/system/schema
Confidence: medium.

### 4. Does Directus manage only a configured schema?

Short answer: Not verified from official docs. Found: `DB_EXCLUDE_TABLES` ("a comma-separated list of tables for Directus to ignore completely", default `spatial_ref_sys,sysdiagrams`) is documented; a community thread uses `DB_SEARCH_PATH=directus,public`; community threads ask for fuller multi-schema support. The official database configuration page does not describe `DB_SEARCH_PATH`.
Implication: Do not rely on schema isolation alone; keep Flyway-owned lead data in a separate PostgreSQL database (or at minimum use `DB_EXCLUDE_TABLES` plus separate roles and grants) and prove the boundary with a test.
Sources: https://directus.com/docs/configuration/database ; https://community.directus.io/t/support-for-multiple-postgres-schemas/1712
Confidence: low.

### 5. Live Preview, Visual Editor, versioning, draft/publish and Next.js

Short answer: Directus has Live Preview (a preview URL per collection), a Visual Editor module (needs a Visual Editor URL and the frontend library; with versioning the URL carries `{{$version}}`), and Content Versioning (a global draft version exists per item once versioning is enabled, added in 11.16.0; field-level permission checks in the Visual Editor since 11.16, library `@directus/visual-editing` v2.0.0 or later). The official Next.js guides use a preview URL that points to an API route with a secret and item id; the route enables Next.js draft mode and the page fetches the requested version.
Implication: Preview is feasible with Next.js draft mode and a secret-protected route handler; confirm in the spike that the Visual Editor and versioning are available on the chosen license tier (the pricing page does not list them).
Sources: https://directus.com/docs/frameworks/nextjs/live-preview-draft-mode ; https://directus.com/docs/guides/content/content-versioning ; https://directus.io/blog/directus-11-16-release
Confidence: medium.

### 6. Flows and webhooks to trigger Next.js revalidation

Short answer: Webhooks are implemented as Flows. An event-hook Flow with type Action (non-blocking) and scopes such as `items.create` and `items.update` can run a Request operation (HTTP call) to an external URL. A multi-item request triggers the flow once per item. Not verified: a dedicated trigger for "version promoted/published"; the trigger page could not be read today.
Implication: Point a non-blocking Flow at a secret-protected Next.js Route Handler that calls `revalidateTag(tag, 'max')`; test bulk imports because one call per item can storm the endpoint.
Sources: https://directus.com/docs/app/flows/triggers ; https://docs.directus.io/app/flows/operations
Confidence: medium.

### 7. Many-to-Any (M2A) for page builder blocks

Short answer: M2A creates an alias field and a junction collection that stores the target collection name; it is the documented matrix/replicator pattern. Found caveats (community threads, not official): item-level permissions do not cascade from the parent through M2A to related collections (reported on 11.11.0), and creating items from the non-junction side is awkward (reported on 11.1.4). Not verified: deep-query performance and current v12 behavior.
Implication: Treat M2A as workable for blocks but prototype permissions and deep queries (`fields=blocks.item:*`) in the first spike, and keep the block set small and typed.
Sources: https://directus.com/docs/guides/data-model/relationships ; https://community.directus.com/t/complex-permissions-cascading-item-level-access-through-m2a-to-directus-comments-and-related-files/1094
Confidence: low.

### 8. Health check and horizontal scaling

Short answer: `/server/health` is enabled by default (`HEALTHCHECK_ENABLED`), reports database, Redis (only if configured), storage and email (only if `EMAIL_VERIFY_SETUP=true`), requires authentication (unauthenticated gets 403; non-admins see only overall status), and is cached for `HEALTHCHECK_CACHE_TTL` (default 5m). For unauthenticated liveness use `/server/ping`. Scaling: the synchronization docs state memory store is for single-container deployments and Redis is recommended for multi-container deployments so caching, rate limiting and WebSockets work across instances; use unique namespaces when sharing a Redis. `CACHE_STORE` and `RATE_LIMITER_STORE` default to `memory`. Azure Blob: the storage driver `azure` exists (`STORAGE_<LOCATION>_DRIVER=azure`); variable names for the container were not confirmed on an official page (Not verified), and `TUS_CHUNK_SIZE` must not exceed 100mb with the Azure driver.
Implication: Kubernetes liveness and readiness probes must use `/server/ping`, not `/server/health`; run Redis (Azure Cache for Redis) if Directus has more than one replica.
Sources: https://directus.com/docs/configuration/healthcheck ; https://directus.com/docs/configuration/synchronization ; https://directus.com/docs/configuration/security-limits ; https://directus.com/docs/configuration/files
Confidence: medium.

### 9. Admin SSO (OpenID/SAML): open or commercial?

Short answer: SSO providers supported are OpenID Connect, OAuth 2.0, SAML and LDAP, but the official auth docs state "SSO requires a license". The pricing page says SSO is not available on Core and cannot be added; it is on Team, Enterprise and the Open Innovation Grant.
Implication: Corporate SSO for editors forces a paid Team or Enterprise license for a client above the Grant thresholds; otherwise use local accounts (weaker for a financial-services client).
Sources: https://directus.com/docs/configuration/auth-sso ; https://directus.com/pricing
Confidence: high.

## Next.js

### 10. Current version and caching APIs

Short answer: Latest stable is Next.js 16.5, published 2026-12-02 (16.4 on 2026-10-06, 16.0 on 2025-10-21). Cache Components (`cacheComponents: true`, `use cache`) shipped in 16.0 and is the default for new apps from `create-next-app`; `partialPrefetching` is paired with it and both will be enabled everywhere in the next major. `updateTag` (Server Actions only, read-your-own-writes), `revalidateTag(tag, 'max')` (stale-while-revalidate; the single-argument form is deprecated) and `revalidatePath` are current; on-demand revalidation works from Route Handlers (`revalidateTag`, `revalidatePath`). ISR with Cache Components is documented. Security releases are monthly (next scheduled 2026-12-15).
Implication: Build on 16.x with Cache Components and tag-based revalidation, and budget a patch window for the monthly security release.
Sources: https://nextjs.org/blog/next-16-5 ; https://nextjs.org/docs/app/getting-started/caching ; https://nextjs.org/docs/app/api-reference/functions/updateTag ; https://nextjs.org/docs/app/api-reference/functions/revalidateTag
Confidence: high.

### 11. Self-hosting with multiple replicas

Short answer: Yes, a shared cache is required for consistency. The docs say each Kubernetes pod has its own copy of the cache by default (memory plus local disk); configure `cacheHandler` (ISR and fetch cache; `cacheMaxMemorySize: 0` to disable in-memory) and `cacheHandlers` (`default` and `remote` for `use cache` and `use cache: remote`) backed by shared storage such as Redis or S3. A handler must serialize entries (Buffer and Map values), bound store size, index tags in the shared store, and implement `refreshTags()` so `revalidateTag` on one pod invalidates all pods. All replicas must also share `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`, use the same build, and set `deploymentId` for version-skew protection. Standalone output (`output: 'standalone'`) produces `.next/standalone/server.js` for Docker; `public` and `.next/static` must be copied manually. Official guidance names community Redis handlers; no first-party Redis handler package is shipped.
Implication: ISR on more than one AKS pod needs a Redis-backed cache handler (a real dependency to build, test and operate), or a CDN-first design where pods are stateless and Front Door absorbs repeat requests.
Sources: https://nextjs.org/docs/app/guides/self-hosting ; https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheHandlers ; https://nextjs.org/docs/app/api-reference/config/next-config-js/output
Confidence: high.

### 12. Draft mode for CMS preview

Short answer: Draft Mode is documented for headless CMS preview. A Route Handler validates a shared secret and slug, calls `draft.enable()` (sets `__prerender_bypass`), and redirects; while on, `fetch`, `use cache` and `unstable_cache` are bypassed and the response is `Cache-Control: private, no-cache, no-store`. Enabling uses GET for CMS convenience (exit should be POST). `draft.enable()` cannot be called inside a caching directive scope. Page last updated 2026-06-02.
Implication: Preview traffic never touches the shared cache; protect the draft route with a secret and verify the slug in the CMS to avoid open redirects.
Sources: https://nextjs.org/docs/app/guides/draft-mode
Confidence: high.

### 13. Third-party script loading

Short answer: `next/script` strategies: `beforeInteractive` (root layout only, critical scripts), `afterInteractive` (default; tag managers and analytics), `lazyOnload` (low priority), and `worker` (Partytown). `worker` is still documented as not stable and not working with the App Router, and requires `experimental.nextScriptWorkers` (the statement is in the 15.x guide and the copy shipped with 16.4.0; not re-read on the live page today). `@next/third-parties` `GoogleTagManager` is still described as experimental in the docs, loads after hydration by default, and accepts a custom script URL (`gtmScriptUrl`, useful for server-side tagging).
Implication: Do not plan on Partytown for the App Router; load GTM through `@next/third-parties` or `afterInteractive`, behind consent, and budget its cost in the performance budget.
Sources: https://nextjs.org/docs/app/guides/scripts ; https://nextjs.org/docs/app/guides/third-party-libraries
Confidence: medium.

### 14. Metadata API, sitemap, robots, redirects, proxy

Short answer: Next.js 16.0.0 renamed `middleware` to `proxy` (file `proxy.ts`, function `proxy`); `middleware` is deprecated; Proxy defaults to the Node.js runtime and the `runtime` config is not available in it (codemod: `npx @next/codemod@canary middleware-to-proxy .`). `sitemap.ts` and `robots.ts` are file conventions (Route Handlers, cached by default); `generateSitemaps` splits sitemaps (docs example uses 50,000 URLs per file; the id is a promise in 16). `redirects()` in `next.config` uses 308 for `permanent: true` and 307 otherwise, matches case-insensitively, and runs before Proxy; Proxy executes after config redirects. For many redirects the guide recommends a custom Proxy solution (data lookup such as a Bloom filter). A documented platform limit of 1,024 redirects appears in older guide text for Vercel; it was not found on the current redirects reference page (Not verified for self-hosted). `generateMetadata` itself was not re-read today (Not verified here; it is stable App Router API).
Implication: Keep the legacy URL map out of `next.config` if it is large or changes often; use Front Door rules or a Proxy lookup, and test redirect counts and latency in CI.
Sources: https://nextjs.org/docs/app/api-reference/file-conventions/proxy ; https://nextjs.org/docs/app/api-reference/config/next-config-js/redirects ; https://nextjs.org/docs/app/api-reference/functions/generate-sitemaps ; https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots
Confidence: medium.

## Azure

### 15. Front Door Standard/Premium routing, rule sets, probes, rollback, classic retirement

Short answer: A route matches host and path patterns (exact match first, then wildcard; patterns are case-insensitive) and forwards to an origin group; rule sets (attached to routes, run in order, "stop evaluating" option) can override the origin group, so one WordPress origin group and one AKS origin group can share a hostname by path. Origin groups run HTTP/HTTPS health probes (User-Agent "Edge Health Probe"; HEAD recommended; probes cannot be disabled when a group has more than one enabled origin). Documented limits: Standard 100 and Premium 200 rule sets per profile, 100 rules per rule set, 50 origins per group. Rollback: no built-in configuration version history was found for Standard/Premium; Microsoft guidance is to define profiles in Bicep or ARM in source control (the activity log shows who changed what, but whether it stores before/after configuration was not confirmed). Retirement: Azure Front Door (classic) retires on 2027-03-31; Azure CDN Standard from Microsoft (classic) retires on 2027-09-30; classic no longer supports managed certificates since 2025-08-15; the tier migration does not support rollback.
Implication: Build Standard/Premium only (never classic), keep the whole profile in Bicep or Terraform delivered in the provider package, and treat "redeploy the previous template" as the rollback runbook.
Sources: https://learn.microsoft.com/en-us/azure/frontdoor/front-door-route-matching ; https://learn.microsoft.com/en-us/azure/frontdoor/front-door-rules-engine ; https://learn.microsoft.com/en-us/azure/frontdoor/classic-retirement-faq ; https://learn.microsoft.com/en-us/azure/azure-resource-manager/management/azure-subscription-service-limits
Confidence: medium.

### 16. Front Door WAF

Short answer: Microsoft states Azure WAF actively supports the latest three Default Rule Set releases; DRS 2.2 (February 2026 release) and DRS 2.1 are listed as supported. The FAQ recommends starting in Detection mode, tuning with diagnostic logs and rule exclusions over weeks, then switching to Prevention (go straight to Prevention only under attack). Exclusion lists are configured per policy under managed rules and per rule. Propagation: "most WAF policy deployments finish in less than 20 minutes", effective once updated across all edge locations. WAF is a global resource; policies attach at profile, domain or route scope (most specific wins). Managed rules need the Premium tier. Rate limiting is available; grouping by JA4 or ASN is Premium preview.
Implication: Plan WAF changes as release items with up to 20 minutes of propagation, run Detection first with logs exported to the shared workspace, and budget Premium for managed rules.
Sources: https://learn.microsoft.com/en-us/azure/web-application-firewall/afds/waf-faq ; https://learn.microsoft.com/en-us/azure/web-application-firewall/ruleset-support-policy ; https://learn.microsoft.com/azure/web-application-firewall/afds/waf-front-door-exclusion
Confidence: medium (FAQ updated 2026-11-24; DRS version detail from a search summary).

### 17. AKS ingress options

Short answer: The Kubernetes Ingress NGINX project ended maintenance in March 2026 (no further releases or security fixes). Microsoft supports critical security patches for the managed NGINX in the application routing add-on only through November 2026 and says to migrate by then. Microsoft names Gateway API the long-term standard and points to (a) the application routing add-on's Gateway API implementation (Istio control plane, GatewayClass `approuting-istio`, needs Azure CLI 2.86.0 or later and managed Gateway API CRDs; default on new AKS Automatic clusters from AKS 1.36; limitations: no request header or body size limits, no Lua, no rate limiting, no `EnvoyFilter`) or (b) Application Gateway for Containers (Azure-hosted data plane, Ingress API and Gateway API v1.6, WAF, mTLS, traffic splitting, ALB Controller in cluster, listed regions only) and (c) the Istio add-on for advanced needs. For production Microsoft's page starts with AKS Automatic. The page does not label the app routing Gateway API implementation GA or preview (Not verified).
Implication: Do not build on ingress-nginx or the managed NGINX add-on; choose between the app routing Gateway API (simple, in-cluster, behind Front Door which already provides WAF and rate limiting) and Application Gateway for Containers (extra Azure cost, more features), and record it in an ADR.
Sources: https://learn.microsoft.com/azure/aks/concepts-network-ingress ; https://learn.microsoft.com/azure/aks/app-routing-gateway-api ; https://learn.microsoft.com/azure/application-gateway/for-containers/overview
Confidence: high.

### 18. Pod secrets without credentials in manifests

Short answer: Microsoft's AKS page lists Workload ID (federated identity credential on a user-assigned managed identity plus the cluster OIDC issuer) as the way for the Secrets Store CSI Driver (Azure Key Vault provider) to read Key Vault; the volume-mount flow does not need the workload identity add-on, and identity bindings let several clusters share one identity. The page lists Service Connector and a node-level user-assigned identity as alternatives. No page labels one as "the official recommendation", but Workload ID is the documented path in the pod security best practices.
Implication: Use a SecretProviderClass with Workload ID per namespace and service account, with no secrets in manifests, images or Git.
Sources: https://learn.microsoft.com/en-us/azure/aks/csi-secrets-store-identity-access ; https://learn.microsoft.com/en-us/azure/aks/developer-best-practices-pod-security
Confidence: medium.

### 19. Azure Database for PostgreSQL flexible server

Short answer: The major version upgrade page lists PostgreSQL 19 (preview, East Asia only), 18, 17, 16, 15, 14, 13, 12 and 11; some other Microsoft pages still list a shorter list, so the lists disagree. Zone-redundant HA replicates synchronously to a standby, failover takes 60 to 120 seconds with zero data loss, and it needs a multi-zone region and General Purpose or Memory Optimized tier; HA does not protect against user errors. Backup retention is 7 days default up to 35 days; restore creates a new server.
Implication: Pick a recent supported major version (check that Directus supports it) and size the 35-day maximum retention; HA is not a substitute for PITR.
Sources: https://learn.microsoft.com/en-us/azure/postgresql/high-availability/concepts-high-availability ; https://learn.microsoft.com/en-us/azure/postgresql/backup-restore/concepts-backup-restore ; https://learn.microsoft.com/en-us/azure/postgresql/configure-maintain/concepts-major-version-upgrade
Confidence: medium.

### 20. Azure Container Apps revisions and traffic splitting (ADR alternative)

Short answer: Multiple revision mode allows weighted traffic splitting across revisions via `configuration.ingress.traffic`; labels give each revision its own FQDN for pre-production testing, and blue/green is done by shifting label weights (the total must equal 100%) and reversing for rollback. Deployment labels are a separate feature marked preview.
Implication: Container Apps offers simple blue/green with built-in revisions, a fair point in the ADR for the considered alternative; the decision to use AKS rests on other criteria (control, ingress and networking options).
Sources: https://learn.microsoft.com/en-us/azure/container-apps/traffic-splitting ; https://learn.microsoft.com/en-us/azure/container-apps/blue-green-deployment
Confidence: high.

### 21. Azure Monitor, Application Insights, access for an external team

Short answer: Node.js: the documented package is `@azure/monitor-opentelemetry` with `useAzureMonitor()` (connection string via `APPLICATIONINSIGHTS_CONNECTION_STRING`; initialize before other libraries; ESM needs a loader). Microsoft's current guidance also points new Node.js projects to the Microsoft OpenTelemetry Distro (`@microsoft/opentelemetry`, `useMicrosoftOpenTelemetry`) and warns not to initialize both; which one to adopt needs a decision. Standard availability tests run from up to 16 locations (at least five recommended), default every 5 minutes, up to 100 tests per resource. Roles: Monitoring Reader (view monitoring data and settings), Log Analytics Reader (query workspace data, no shared keys), Log Analytics Data Reader (narrowest, queries and table data); a read-only role can be assigned at workspace or Application Insights resource scope.
Implication: Ask the provider for Monitoring Reader plus Log Analytics Reader on the workspace and Application Insights resource, and choose the OpenTelemetry package in an ADR before instrumenting.
Sources: https://learn.microsoft.com/en-us/azure/azure-monitor/app/opentelemetry-enable ; https://learn.microsoft.com/en-us/azure/azure-monitor/app/availability ; https://learn.microsoft.com/en-us/azure/role-based-access-control/built-in-roles/monitor ; https://learn.microsoft.com/en-us/azure/azure-monitor/logs/manage-access
Confidence: medium.

## Flyway

### 22. Flyway Community, undo, Docker, CI usage

Short answer: Flyway Community (open source, Apache 2.0 per Redgate material) supports `info`, `validate`, `migrate` and `repair`; `undo` is listed as a Teams edition command in Redgate's command reference (last updated 2026-11-19), so it is paid. Redgate states open source users should use the `flyway/flyway` Docker image (the `redgate/flyway` image is for licensed editions); mounts are `/flyway/conf`, `/flyway/sql`, `/flyway/drivers`, `/flyway/jars`, and running with no arguments prints help. In CI: `flyway validate` fails when applied migrations differ from available ones (checksums, missing files) and `flyway info` shows applied and pending state; exact flags and exit-code behavior were not re-verified today (Not verified).
Implication: Use forward-only migrations with a tested "fix forward" runbook (no undo scripts), run `validate` and `info` as CI gates, and ship the migrations folder in the delivery package.
Sources: https://documentation.red-gate.com/flyway/reference/commands ; https://documentation.red-gate.com/fd/flyway-docker-321585710.html
Confidence: high.

## SEO and analytics

### 23. Google guidance on site moves with URL changes

Short answer: Google recommends permanent redirects (301 or 308) from old to new URLs, one-to-one where possible, and keeping them as long as possible, generally at least one year. The Change of Address tool help page says at least 180 days, longer while Google still sends traffic, and suggests keeping the old domain registered for at least a year. The tool applies only to domain or subdomain moves (not HTTP to HTTPS, www to non-www, or path changes inside a domain) and requires ownership of both properties.
Implication: Plan redirects for at least 12 months with a 1:1 URL map tested in CI; Change of Address is only relevant if the portal or a microsite changes domain.
Sources: https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes ; https://support.google.com/webmasters/answer/9370220
Confidence: high.

### 24. Server-side GTM and Consent Mode v2

Short answer: Server-side tagging uses the same tag, trigger and variable model with a server container you must host yourself (Cloud Run, App Engine or another platform); Google lists faster pages among the benefits but the page does not explicitly say it reduces client-side JavaScript, and hosting cost is not stated. Consent Mode v2 added `ad_user_data` and `ad_personalization` to `ad_storage` and `analytics_storage` (November 2023); with server-side tagging you need a web container to collect consent and a server container with a GA4 client to receive it. In basic mode denied consent blocks Google tags entirely; in advanced mode tags send cookieless pings. IAB TCF v2.3 became mandatory on 2026-03-01 for TC strings. Not verified: a Google statement quantifying client JS reduction.
Implication: Server-side tagging can move vendor pixels off the browser but adds a hosted container to run and pay for; decide it after measuring the current tag payload.
Sources: https://developers.google.com/tag-platform/tag-manager/server-side ; https://developers.google.com/tag-platform/security/guides/consent ; https://developers.google.com/tag-platform/tag-manager/server-side/consent-mode
Confidence: medium.

### 25. Core Web Vitals

Short answer: The current stable metrics are LCP (good at 2.5 s or less), INP (200 ms or less) and CLS (0.1 or less), measured at the 75th percentile of page loads, split by mobile and desktop. The web.dev article was published 2020-05-04 and last updated 2024-10-31, which is older than 12 months (STALE flag), but the thresholds match the long-standing published values.
Implication: Set performance budgets and CI gates on LCP 2.5 s, INP 200 ms and CLS 0.1 at p75, with field data as the final judge.
Sources: https://web.dev/articles/vitals
Confidence: high.

## Findings that change the design

1. Directus v12 is under MSCL, not BSL 1.1: free use with no limits only below 50 employees and US $5M revenue (Grant); the free Core tier caps at 3 seats, 25 collections and 5 flows with no SSO. A financial-services client likely needs a paid Team or Enterprise license, so the license decision comes before the build.
2. Directus SSO (OpenID, SAML) requires a license; without it editors use local accounts.
3. Directus `/server/health` requires authentication (403 otherwise); Kubernetes probes must use `/server/ping`, and more than one replica needs Redis for cache, rate limiter and WebSockets.
4. Schema promotion should use Environment Sync (12.2.0 or later, identical versions, admin token), because the plain schema snapshot is data model only; keep Directus and Flyway data in separate databases because schema isolation by `DB_SEARCH_PATH` is not officially documented.
5. Next.js ISR and `use cache` on several AKS pods are inconsistent by default (per-pod cache): a Redis-backed `cacheHandler` and `cacheHandlers` with `refreshTags()`, a shared `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` and a `deploymentId` are required.
6. Next.js 16.5 is current: `middleware` is now `proxy` (Node runtime), `redirects()` emits 308/307, large redirect maps belong in Proxy or Front Door, and the Partytown `worker` strategy still does not work with the App Router.
7. Ingress: ingress-nginx is retired (March 2026) and Microsoft ends managed NGINX support in November 2026, so the design uses the app routing Gateway API (Istio-based, no rate limit or body-size controls) or Application Gateway for Containers.
8. Edge: Front Door classic retires 2027-03-31 and CDN Standard classic 2027-09-30; Standard/Premium has no documented built-in rollback (redeploy from IaC), WAF changes take up to about 20 minutes, and Flyway `undo` is paid, so rollback means IaC redeploy and fix-forward migrations. Redirects for the move must stay at least one year.
