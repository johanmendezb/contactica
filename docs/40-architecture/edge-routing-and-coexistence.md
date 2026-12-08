---
id: ARCH-edge-routing
type: architecture
title: "Edge routing and coexistence"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [ARCH-target-architecture, ARCH-availability, ADR-0004-edge-coexistence-strangler-fig, ADR-0009-release-strategy-and-rollback]
---

# Edge routing and coexistence

WordPress and the new platform serve the same hostname at the same time. Azure Front Door decides, per URL path, which origin answers. This is the strangler fig (Decision, [ADR-0004](../90-decisions/ADR-0004-edge-coexistence-strangler-fig.md)).

## Origin groups

| Origin group | Origins | Notes |
| --- | --- | --- |
| `og-wordpress` | Legacy WordPress | Default for everything not yet migrated |
| `og-next` | AKS Gateway (priority 1), Blob static fallback (priority 2) | Health probes per origin; automatic failover to the fallback |

Front Door matches host and path patterns, exact before wildcard, and rule sets can override the origin group (Verified: external verification Q15). Use Standard or Premium only; classic retires 2027-03-31.

## Route table example

| Priority | Match | Origin group | Slice |
| --- | --- | --- | --- |
| 1 | `/api/*`, `/_next/*` | `og-next` | Platform assets and endpoints |
| 2 | `/seguros/auto/*` | `og-next` | Migrated product slice (example) |
| 3 | `/blog/*` | `og-next` | Migrated articles (example) |
| 4 | host `microsite-a.example` `/*` | `og-next` | Host-based microsite (example) |
| 99 | `/*` | `og-wordpress` | Everything else |

The paths are illustrative (Assumption: real inventory comes from the WordPress crawl). Order and specificity guarantee one origin per URL at any time.

## Slice lifecycle

1. **Inventory:** crawl, sitemaps, Search Console and analytics top pages produce the URL list and the redirect map.
2. **Build:** blocks, templates, metadata and redirects for the slice.
3. **Shadow and staging validation:** the slice is served on a preview hostname; contract tests compare titles, canonicals, structured data, status codes and performance budgets against the WordPress original.
4. **Route flip:** a pull request changes the route table in IaC; the provider applies it.
5. **Observation window:** WordPress stays reachable; synthetic checks and Search Console are watched (window length is a proposal to agree with the client).
6. **Retire the WordPress route** only after the window passes; redirects stay at least 12 months (Verified: external verification Q23).

## Rollback

Rollback is a route flip back to `og-wordpress`, delivered by redeploying the previous IaC version. Front Door Standard and Premium have no documented built-in configuration rollback, and propagation takes minutes (WAF policies up to about 20 minutes; Verified: external verification Q15, Q16). The runbook therefore names the last-known-good template and the expected propagation time. Edge changes are releases and carry contract tests (Decision D-12).

## Avoiding duplicate indexing

- One origin per URL at a time; no path is served by both.
- Self-referencing canonical on every page; the new platform emits the same public URL, not an origin hostname.
- Origin hostnames and preview hostnames send `noindex` and are blocked from crawlers, and origins reject requests that bypass Front Door.
- URLs are kept identical where possible; changed URLs get a single 301 or 308, no chains.

## Cookie, session and analytics continuity

- Both origins sit under the same public host, so first-party cookies (consent, GTM client id) are shared if set on the host domain with the same attributes (Assumption: the current cookie scope is confirmed in the inventory).
- Authentication and personalization are out of scope; only anonymous browsing crosses origins.
- GTM container, GA4 property and consent configuration are the same on both origins, so sessions are not split mid-journey; page-view parameters add an `origin` dimension for comparison during migration.

```mermaid
sequenceDiagram
  participant V as Visitor
  participant FD as Front Door and WAF
  participant WP as WordPress origin
  participant GW as AKS Gateway and web
  participant FB as Blob fallback
  V->>FD: GET /seguros/auto/cotizar
  FD->>FD: WAF rules, route match
  alt slice migrated
    FD->>GW: forward to og-next
    GW-->>FD: 200 HTML, cache headers
  else AKS unhealthy
    FD->>FB: failover origin
    FB-->>FD: 200 static snapshot
  end
  FD-->>V: response
  V->>FD: GET /contacto-antiguo
  FD->>WP: route /* to og-wordpress
  WP-->>FD: 200 or 301
  FD-->>V: response
```
