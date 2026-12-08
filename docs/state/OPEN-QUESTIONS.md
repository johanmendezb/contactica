---
id: STATE-open-questions
type: state
title: Open Questions
status: current
confidence: assumption
sources: [the case document provided by the client team]
verified_at: n/a
updated: 2026-12-07
related: [PROD-case-analysis, PROD-case-brief, ARCH-external-verification]
---

# Open Questions

Prioritized by decision impact. Until a question is answered, we work with the stated assumption (label: Assumption). See [Case Analysis](../10-product/case-analysis.md).

## Questions for the client

| # | Question | Why it matters (decision affected) | What we assume until answered |
|---|---|---|---|
| 1 | Directus v12 is under the MSCL license (not BSL). Is a commercial license (Team or Enterprise, needed for SSO and above the free Core caps of 3 seats, 25 collections, 5 flows) acceptable, and how fast can procurement close? | CMS choice (P3), SSO, content model size; procurement is on the critical path | Yes, confirmed in week 1; the demo runs within Core limits |
| 2 | Can the infrastructure provider manage Azure Front Door routes as versioned infrastructure as code, with a last-known-good version? | Strangler fig at the edge (P1) and edge rollback (P11) depend on it | Yes; if not, we use a documented manual runbook with contract checks |
| 3 | Does the provider operate AKS, and can it provide Gateway API ingress (Application Gateway for Containers, since ingress-nginx is retired) and managed Redis (Azure Cache for Redis) for the Next.js cache and Directus? | Runtime and ingress choice (P2), ISR on several pods (P7) | AKS, Gateway API and Redis available; otherwise Azure Container Apps with the same delivery package |
| 4 | Which CDN/WAF product is in place today (Front Door classic, which retires 2027-03-31, or Standard/Premium), who owns its config, and are rules in Detection or Prevention mode? | The P0 trigger sits here (P11); rollback and WAF propagation timing (P14) | Front Door Standard/Premium with WAF in Prevention, provider-owned |
| 5 | Which CRM is used, and does it support idempotent lead creation (API, webhook, dedupe key)? | Lead pipeline adapter and duplicate handling (P5) | An API accepting an idempotency key or dedupe field |
| 6 | Can our team get read-only Application Insights and Search Console access? | Observability without server access (P13), URL inventory (P8) | Yes, both granted before the first slice |
| 7 | Is there a staging environment that mirrors production, and can we rehearse the delivery package there? | Rollback rehearsal and package validation (P10) | Staging can be created in the provider's Azure |
| 8 | How many microsites exist, and what is the content volume (pages, articles, media)? | Slice order, migration effort, quarter scope | 3 to 6 sites, at most tens of thousands of content items |
| 9 | What is the formal release approval flow, who approves, and what is the lead time? | Release cadence and package contents | About one week lead time, one approval board |
| 10 | What are today's baselines for Core Web Vitals, traffic, organic landing pages and lead volume? | SLO values, success metrics, Service Bus decision | Unknown; we baseline in week 1; lead volume modest |
| 11 | Who owns each tag and pixel (Marketing, Data, Media), and who can sign off removal? | Tag governance (P9) | Owners exist per department; no tag removed without sign-off |
| 12 | What consent, privacy and data-residency requirements apply to lead data? | Leads database design, logging, region | Standard consent management; data stays in a regional Azure location |

## Questions for the project owner

Internal decisions still open (maximum 5).

1. Do we present SLO example numbers on the slides, or only the SLO categories until the client gives baselines?
2. Which slice do we show as the implemented demo (lead capture flow or one content page type) given the three hour framing?
3. Do we name Azure Container Apps on a slide as the fallback, or keep it for Q&A only?
4. How much of the AI agent workflow of this repository do we reveal live in the demo (AGENTS.md and agent definitions)?
5. Spanish first, English first, or both decks on Friday 2026-12-11?
