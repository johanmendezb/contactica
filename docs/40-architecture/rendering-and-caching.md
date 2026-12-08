---
id: ARCH-rendering
type: architecture
title: "Rendering and caching"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [ARCH-target-architecture, ARCH-availability, ADR-0007-rendering-strategy]
---

# Rendering and caching

Next.js 16 on AKS (Verified: external verification Q10). The default is static or incrementally regenerated pages with tag-based revalidation ([ADR-0007](../90-decisions/ADR-0007-rendering-strategy.md)).

## Per page type

| Page type | Strategy | Revalidation trigger | Cache tags |
| --- | --- | --- | --- |
| Home | SSG with ISR | Directus publish of home or featured items | `home`, `nav` |
| Product | SSG with ISR | Publish of the product or its blocks | `product:<slug>`, `nav` |
| Landing (campaign) | SSG with ISR | Publish of the landing | `landing:<slug>` |
| Article | ISR | Publish of the article | `article:<slug>`, `listing:articles` |
| Listing | ISR | Publish of any member item | `listing:<type>` |
| Search and simulators | SSR only for request-dependent parts, shell static | None (per request) | none |
| Forms | Static shell, client submit to a route handler | Form definition publish | `form:<id>` |
| Preview | Draft mode, SSR, never cached | Not applicable | none |

Strategy per page is a Decision; real page types come from the inventory (Assumption).

## Publish flow

```mermaid
sequenceDiagram
  participant E as Editor
  participant D as Directus
  participant F as Directus Flow
  participant N as Next.js route handler
  participant R as Redis cache
  participant FD as Front Door
  E->>D: publish item
  D->>F: items.update, non-blocking
  F->>N: POST /api/revalidate with signed secret and tags
  N->>N: verify secret, allowlist tags
  N->>R: revalidateTag stale-while-revalidate
  R-->>N: tags invalidated for all pods
  N->>FD: purge changed paths when edge caching is on
  FD-->>E: next request gets fresh page
```

Details:

- The Flow is an action (non-blocking) event hook calling a secret-protected Route Handler that runs `revalidateTag(tag, 'max')` (Verified: external verification Q6, Q10). Bulk imports fire one call per item, so the handler debounces and caps tags per request.
- The secret is a Key Vault value; the handler also checks an allowlist of tag patterns and rejects unknown ones.

## Shared cache across pods

Each pod keeps its own cache by default, so ISR and `use cache` diverge across replicas (Verified: external verification Q11). Therefore:

- A Redis-backed `cacheHandler` and `cacheHandlers` with `refreshTags()`, bounded size and tag index.
- A single `deploymentId` per release so assets and routes from blue and green do not mix.
- A shared `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` across all replicas and both colors.
- The handler is a real component to build, test and operate (cost accepted, Decision).

## Front Door caching

| Content | Rule |
| --- | --- |
| `/_next/static/*` | Cache, long TTL, immutable (hashed file names) |
| Public HTML | Short TTL with stale-while-revalidate, or no edge cache until Redis behavior is proven in staging |
| `/api/*`, preview, form submit | Never cached |
| Media | Cache by URL with versioned asset ids |

Purge is by path after revalidation, as part of the Flow or the handler; purge propagation time is an Assumption to measure. Cookies set by draft mode bypass the cache.

## When Directus is down

- Published pages keep serving from the Redis and in-memory caches; ISR keeps the last good page when regeneration fails.
- New pages not yet cached fail to render; the static fallback origin covers critical pages (see [availability](availability-and-zero-downtime.md)).
- Editors cannot publish; queued revalidations are not lost because the published state is in the database and a periodic reconcile job re-requests recent tags (proposal).
- Forms keep working because the form definitions are cached and submission only needs the leads database.
