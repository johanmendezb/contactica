---
id: SPEC-web-slice
type: spec
title: "Web slice: Next.js app on Directus and the leads database"
status: draft
confidence: verified-code
sources: [apps/web, packages/lead-contract, db/leads/migrations, docs/40-architecture/rendering-and-caching.md, docs/40-architecture/security.md, docs/90-decisions/ADR-0010-third-party-scripts-and-consent.md]
verified_at: 33dd7ca
updated: 2026-12-08
related: [ARCH-rendering, ARCH-security, DOM-lead-lifecycle, DATA-content-model, SPEC-lead-pipeline, ADR-0010-third-party-scripts-and-consent]
---

# Web slice: Next.js app on Directus and the leads database

**Decision**: `apps/web` (`@contactica/web`) is Next.js 16.5.1 (App Router, TypeScript strict, `output: "standalone"`). It renders published Directus content as ISR pages tagged per collection and per item, and it owns the write half of the lead pipeline (validate, then one transaction into the leads database; delivery is [the worker](SPEC-lead-pipeline.md)).

## Routes

| Route | Behavior |
| --- | --- |
| `/` and `/[...slug]` (one optional catch-all) | Page by `pages.path`; blocks through the block renderer. A published form whose `slug` matches (for example `/contacto`) is served when no page claims the path. |
| `/productos/[slug]` | `financial_products` with category, disclaimers, primary form, FinancialProduct JSON-LD. |
| `/blog`, `/blog/[slug]` | Article listing and article with Article JSON-LD. |
| `/sitemap.xml`, `/robots.txt` | Sitemap from Directus (hourly). Robots is per request: `Disallow: /` unless `SITE_ENV=production`. |
| `POST /api/leads` | See "Lead capture". |
| `POST /api/revalidate` | Header `x-revalidate-secret` (constant-time compare), body `{"tag"}` or `{"tags"}`, tag allowlist and a cap of 20, then `revalidateTag(tag, 'max')`. |
| `GET /api/health` | Readiness: leads database required (503 if down); Directus down reports `degraded` with 200 (cached pages and the form still work, see rendering doc); `HEALTH_REQUIRE_DIRECTUS=true` makes it fatal. `?probe=live` answers 200 touching nothing. |
| `GET /api/draft?secret&slug` | Constant-time compare with `PREVIEW_SECRET`, same-site relative `slug` only, enables draft mode; `?disable=1` leaves it. In draft mode reads bypass the cache and drop the status filter. |

Unknown paths are a real 404 with a not-found page. Metadata comes from `seo_metadata` (title, description, robots) with an absolute self-referencing canonical; JSON-LD is Organization (layout), FinancialProduct, Article, and FAQPage when a `block_faq` has `emit_json_ld` not false.

## Data layer and blocks

`src/lib/directus.ts` is a typed `fetch` wrapper (no SDK) that sends the static `web-reader` token. Every public read carries the filter **status = published, site = `SITE_ID`, `publish_at` null or reached**, because the free Directus tier cannot enforce row rules (see [content model](../50-data/content-model.md), "Implemented in the slice"). Fetches use the Next fetch cache with tags: collection (`pages`, `financial_products`, `articles`, `forms`, `navigation`, `site_settings`), item (`page:<path>`, `product:<slug>`, `article:<slug>`, `form:<id or key>`) and the rendering-doc names (`home`, `nav`, `listing:articles`), plus a 300 s safety-net `revalidate`. The Directus Flow sends the collection name as the tag, which this set covers.

The block renderer maps `block_hero`, `block_rich_text`, `block_cta`, `block_card_grid`, `block_faq`, `block_product_highlight` and `block_form`. An unknown collection renders nothing and logs `unknown_block_type`. Rich text and FAQ answers pass `sanitize-html` (tag and attribute allowlist, `http(s)`, `mailto`, `tel` only).

## Lead capture

`POST /api/leads` in order: rate limit (fixed window per client hash, Redis `INCR`+`EXPIRE`, in-memory fallback, default 20 per minute) then size cap 16 KB, JSON parse, honeypot (non-empty `honeypot` answers 202 with a random id and stores nothing), `Idempotency-Key` header (16 to 128 URL-safe characters, else 400), envelope parse (`LeadSubmissionInput`), site check, form definition read through the cache and `buildValidator` over `fields` (unknown fields and bad values are 422, unknown form 422), consent version must equal the published consent text version (409 otherwise). Then one transaction inserts `lead_submission` (status `pending_delivery`) and `lead_outbox`; the 202 `{submissionId}` is sent after commit. A repeated key hits `ON CONFLICT DO NOTHING` and returns the original id (still 202). Store or CMS failures are 503 with `Retry-After`. Logs are JSON with a correlation id (`x-correlation-id` or generated, echoed in the response), outcome and status; no field values, no IP (only a hash is used for the limiter key).

The web role is `lead_app` (insert, and select on id, status and idempotency key only). The browser form (`LeadForm`) is built from the Directus definition (field types from the contract allowlist), generates the `Idempotency-Key` per attempt and **reuses it** while the outcome is unknown (network error, 5xx, 429) and the values are unchanged; a definitive rejection starts a new key. "Recibimos tu solicitud" is shown only after a 202.

**Synthetic leads**: `X-Synthetic-Test` marks the row `is_test = true`. The column did not exist; Flyway `V4__is_test_flag.sql` adds it (additive, default false, N-1 safe) as the testing strategy already required.

## Consent and third-party tags

`ConsentAndTags` shows an accessible banner (`role="dialog"`, Accept and Reject) until a choice is stored in `localStorage`. Only on Accept, and only if `NEXT_PUBLIC_GTM_ID` matches `GTM-XXXX`, a `next/script` `afterInteractive` snippet sets Consent Mode v2 defaults to denied, updates to granted, and loads GTM. No tag script exists before consent.

## Headers, redirects, robots

`next.config.ts` sends CSP (allowlist for GTM and Google Analytics hosts, `frame-ancestors 'none'`, `object-src 'none'`), HSTS (2 years), `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy`. Legacy redirects are read at **build time** from `seo/redirect-map.csv` into permanent `redirects()` with the CSV status (301 or 308). Rows identified by a query string (`/?p=123`) cannot be config redirects without leaking the query into the target, so they are inlined as `LEGACY_QUERY_REDIRECTS` and answered by `src/proxy.ts` in one hop. `skipTrailingSlashRedirect` is on so `/seguros-de-auto/` goes straight to the target instead of through a normalization hop. `src/proxy.ts` also adds `X-Robots-Tag: noindex, nofollow` whenever `SITE_ENV` is not `production` (static pages cannot know the environment).

## Shared cache (Redis)

`apps/web/cache-handler.cjs` is wired as `cacheHandler` with `cacheMaxMemorySize: 0`. It stores ISR pages, route responses and fetch results in Redis (`REDIS_URL`), serializing `Buffer` and `Map`, with a TTL (7 days default) and keys prefixed by `NEXT_DEPLOYMENT_ID`, so blue and green never read each other's pages. Tags are not indexed: `revalidateTag` writes a timestamp per tag (shared by both colors, because the Flow reaches only one) and an entry written before that timestamp is a miss. Without `REDIS_URL` it falls back to a bounded process-local map; Redis errors degrade to a miss. **Limits**: invalidation is blocking (a stale entry becomes a miss) instead of stale-while-revalidate, and `cacheHandlers` (plural, for `'use cache'`) is not configured because the app does not use Cache Components. Verified: after a request the Redis keyspace holds `contactica:next:<deploymentId>:entry:...` for the home, product and blog pages.

## Image, Dockerfile, deployment

`apps/web/Dockerfile` (build from the repo root): deps, build and runtime stages on `node:22-alpine`, pnpm via corepack, non-root uid 10001, no `HEALTHCHECK` (probes are in Kubernetes). Build args: `NEXT_PUBLIC_SITE_URL` (canonical host, **baked**, always the production URL even for staging, which is noindex), `NEXT_PUBLIC_GTM_ID` (baked), `NEXT_DEPLOYMENT_ID` (release id, also an `ENV` so the cache handler sees it). The CMS need not be reachable at build time: layout reads and `generateStaticParams` degrade during `next build` and pages are rendered on first request. Blue and green use one repository and two digests (`infra/k8s/README.md`); the per-Deployment `NEXT_DEPLOYMENT_ID` env was removed because the id is baked, and the cache `emptyDir` mounts at `/app/apps/web/.next/cache`.

## Run it

```
pnpm stack:up && pnpm db:migrate && pnpm cms:apply && pnpm cms:seed   # once
pnpm dev:web                                  # development on :3000 (reads the root .env)
pnpm e2e                                      # next build, next start, Playwright
pnpm --filter @contactica/web test            # vitest (needs the leads database for the lead tests)
BASE_URL=http://localhost:3000 EXPECT_ENV=nonprod pnpm --dir tests/edge-contract exec playwright test
```

## Deviations and known limits

- **CSP uses `'unsafe-inline'` for scripts**, not nonces ([security](../40-architecture/security.md) asks for nonces): a per-request nonce makes every page dynamic and defeats ISR. Trade-off recorded; enforce-mode CSP is on, report-only was skipped.
- `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_GTM_ID` are build-time values (static HTML). Runtime-only values: `SITE_ENV`, secrets, URLs of backends.
- Hero images and other `directus_files` are not rendered: Directus is in-cluster only, so a media route or loader is a follow-up (BACKLOG).
- Trailing-slash variants of normal pages answer 200 (canonical covers them) instead of redirecting.
- Edge contract payload: the suite sent a flat body; it now sends the `LeadSubmissionInput` envelope (`siteId`, `formKey`, `formVersion`, `fields`, `consent`, `honeypot`). The redirect map rows for the article now point at the seeded slug `como-elegir-seguro-auto`. The suite's Playwright pin moved to 1.59.1 to match the browsers installed here.
- Redirect map targets `/productos/seguro-vida`, `/productos/seguro-hogar`, `/nosotros`, `/blog/que-cubre-un-seguro-de-hogar` are now in the seed and the PDF is a placeholder in `apps/web/public/documentos/`: the edge-contract suite passes 22 of 22 against the compose `web` service.
- **Redis is non-critical** (fix 2026-12-10): with Redis stopped the stack used to answer 500 on pages and 503 on leads. The shared cache handler now writes through to a per-process map with timeouts and a circuit breaker, the flags provider and rate limiter fall back (registry defaults, in-memory window), and the form definition keeps a last-known-good copy. Limit: the local Directus uses Redis for its cache and rate limiter and itself answers 500 without it, so only warm pods (already rendered or already posted a lead) ride out an outage; see the dependency failure matrix in [availability](../40-architecture/availability-and-zero-downtime.md).
