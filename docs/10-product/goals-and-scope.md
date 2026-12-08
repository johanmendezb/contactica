---
id: PROD-goals-scope
type: product
title: "Goals and scope"
status: draft
confidence: proposed
sources: [docs/10-product/case-brief.md, docs/10-product/case-analysis.md, docs/state/OPEN-QUESTIONS.md]
verified_at: n/a
updated: 2026-12-08
related: [PROD-case-brief, PROD-case-analysis, PROD-quarter-roadmap, PROD-stakeholders, STATE-open-questions]
---

# Goals and scope

Business outcomes first. Problems are Case facts: plugins and tags degrade Core Web Vitals and ranking; forms and structural changes are slow and regression-prone; production sits with a provider.

## 1. Business outcomes

| Outcome | What it means | Problem it answers |
| --- | --- | --- |
| Protect organic traffic | A migrated page keeps its URL, or a single permanent redirect; no lost landing pages | SEO risk of a platform change |
| Improve Core Web Vitals | Faster pages, third-party scripts off the critical path | Plugins and GTM/pixels degrade CWV |
| Faster form delivery as content | A new lead form is content configuration, not a deploy | Slow, regression-prone CRM forms |
| Safer releases | Evidence-backed delivery packages, tested rollback, edge change governance | Provider-controlled production, zero tolerance for outages |
| No lost leads | A lead accepted is stored and delivered to the CRM, or reviewed manually | Lead capture is the business value of the sites |

## 2. In scope this quarter

Decision: scope is deliberately narrow, ordered by value (lead pipeline first).

| Area | Included |
| --- | --- |
| Foundation | Monorepo, CI with quality gates, delivery package format, environments agreed with the provider |
| Platform | Next.js frontend and Directus on PostgreSQL, with the content model for pages, blocks, products, articles, forms and settings |
| Coexistence | Front Door routing so migrated slices and WordPress run together, each slice reversible |
| First slice | One content area and the lead capture flow (outbox, worker, CRM adapter) in production under controlled rollout |
| SEO | URL inventory, redirect map tested in CI, metadata, sitemap, structured data, monitoring per slice |
| Tags | Inventory with owners, removal of dead tags with sign-off, consent-aware loading |
| Operations | Observability with read-only access, P0 runbook, edge contract tests |
| Team and AI | Ownership model and agent workflow with human approval |

## 3. Explicitly not promised this quarter

- Full migration of all microsites (we migrate slices in value order; the rest is the backlog).
- Multi-region deployment (zone redundancy in one region only; multi-region only if the agreed SLO requires it).
- Server-side tagging (decide after measuring tag payload).
- In-product AI features such as alt text suggestions (quarter 2 option).
- Replacing the CRM or changing marketing tooling.
- Any change to production that bypasses the provider and the formal approval flow.

## 4. Success measures

No numbers are invented. Each measure is baselined in weeks 1 and 2, then a target is agreed with the client. Industry thresholds for Core Web Vitals (p75: LCP 2.5 s, INP 200 ms, CLS 0.1) are the reference for "good", not a promise for every page.

| Measure | Baseline source | Target |
| --- | --- | --- |
| Organic sessions and landing page impressions on migrated slices | Search Console, analytics | Neutral or better after stabilisation; migration is a risk event |
| Core Web Vitals (p75) per page type | Field data and Lighthouse | Agreed after baseline |
| Lead acceptance success and CRM delivery rate | Current form and CRM logs | Agreed after baseline; zero lost leads |
| Time to ship a new form | Recent form requests | Agreed after baseline |
| Release lead time and rollback incidents | Provider release history | Agreed after baseline |
| Redirect health (404s, chains) on migrated URLs | Crawl | Zero 404s and zero chains (gate) |

## Related

- [Quarter roadmap](quarter-roadmap.md)
- [Stakeholders](stakeholders.md)
- [Open questions](../state/OPEN-QUESTIONS.md)
