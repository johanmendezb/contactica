---
id: QA-budgets
type: quality
title: "Performance and SEO budgets"
status: draft
confidence: proposed
sources: [https://web.dev/articles/vitals, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [QA-testing-strategy, QA-dod, OPS-ci-cd, ADR-0010-third-party-scripts-and-consent]
---

# Performance and SEO budgets

Case fact: plugins and GTM/pixels degrade Core Web Vitals and SEO. No baseline numbers were given (Assumption: we baseline the current site in week 1). Budgets below are Decisions, proposed for calibration; the Core Web Vitals thresholds are Verified.

## Core Web Vitals thresholds

Verified: LCP 2.5 s or less, INP 200 ms or less, CLS 0.1 or less, measured at the 75th percentile of page loads, split by mobile and desktop (https://web.dev/articles/vitals, read 2026-12-07; external verification Q25). The page was last updated 2024-10-31, which is older than 12 months, but the thresholds match the long-standing published values. Field data is the final judge; lab budgets are the early warning.

## Budgets per page type

JS means compressed JavaScript transferred on first load (proposals, to calibrate after the first build).

| Page type | JS budget | LCP (lab, mobile) | CLS | Total transfer | Notes |
| --- | --- | --- | --- | --- | --- |
| Home | 170 KB | 2.5 s | 0.1 | 1.2 MB | Image priority on the hero |
| Product | 150 KB | 2.5 s | 0.1 | 1.0 MB | Static or ISR |
| Landing (campaign) | 130 KB | 2.0 s | 0.05 | 0.9 MB | Marketing tags concentrate here |
| Article | 120 KB | 2.5 s | 0.1 | 1.0 MB | Mostly text |
| Lead form page | 160 KB | 2.5 s | 0.1 | 1.0 MB | INP matters most |
| Search or simulator | 220 KB | 3.0 s | 0.1 | 1.2 MB | Request-dependent, only if built |

INP cannot be measured reliably in a lab; the lab proxy is Total Blocking Time under 200 ms, and the real INP target of 200 ms at p75 is checked from field data.

## Lighthouse CI assertions

Run on a build of the exact image, against representative URLs per page type, 3 runs, median, mobile throttling profile.

| Assertion | Level |
| --- | --- |
| `largest-contentful-paint` at most 2500 ms (landing 2000 ms) | error |
| `cumulative-layout-shift` at most 0.1 (landing 0.05) | error |
| `total-blocking-time` at most 200 ms | error |
| `resource-summary:script:size` within the page-type JS budget | error |
| `resource-summary:third-party:size` within the third-party budget | error |
| Category scores: performance at least 0.9, accessibility at least 0.95, SEO at least 0.95, best practices at least 0.9 | warn at first, error after two weeks of stable data |
| `is-crawlable`, `canonical`, `meta-description`, `document-title`, `link-text` | error |
| `uses-text-compression`, `uses-long-cache-ttl` for static assets | warn |

A budget change is a PR to the budget file and needs Eng lead approval with a stated reason.

## Third-party script budget

Tied to [ADR-0010](../90-decisions/ADR-0010-third-party-scripts-and-consent.md).

| Rule | Proposal |
| --- | --- |
| Total third-party JS | At most 60 KB compressed before user interaction (excluding the consent banner) |
| Third-party main-thread time | At most 250 ms total in the lab run |
| Requests | At most 10 third-party requests before interaction |
| New tag | Needs a named owner, a purpose, a consent category and a measured cost before it merges |
| GTM | Loaded after the interaction-critical path (strategy `afterInteractive` or later); the budget gate fails if GTM blocks LCP |
| Field | Third-party script load time and long tasks tracked in real-user data per release |

## SEO checks (CI and post-deploy)

Case fact: ranking is the stated pain. Verified: Google recommends permanent redirects (301 or 308), one to one, kept at least a year (external verification Q23).

| Check | Rule | Where |
| --- | --- | --- |
| Status codes | Every URL in the inventory returns 200 or a single permanent redirect; no 404 or 5xx | CI redirect test, nightly crawl of staging |
| Single 301 hop | Redirects resolve in one hop, 301 or 308, no chains or loops | CI |
| Redirect lifetime | Map kept at least 12 months | Policy |
| Canonical | Every indexable page has one self-referencing absolute canonical; no canonical to a redirect or non-200 | CI |
| Sitemap | Valid XML, absolute URLs, only indexable 200 URLs, per-site sitemap, referenced from `robots.txt` | CI |
| noindex on non-prod | `X-Robots-Tag: noindex` and restrictive `robots.txt` on every non-production environment; absent on production | CI and edge contract suite |
| Metadata | Unique title and description per page, within length ranges; Open Graph present | CI |
| JSON-LD | Valid and matching visible content: Organization, BreadcrumbList, FAQPage, Article, FinancialProduct where valid; no invented properties | CI with a validator |
| Hreflang and language | Only where the content exists in more than one language (Assumption: confirm) | CI if applicable |
| Internal links | No links to redirected or 404 URLs | CI crawl |
| Post-slice monitoring | Search Console coverage and 404 report, weekly for 8 weeks after each slice | Mid |
