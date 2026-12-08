---
id: ADR-0010-third-party-scripts-and-consent
type: decision
title: "ADR-0010: Third-party scripts and consent"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md, https://web.dev/articles/vitals]
verified_at: n/a
updated: 2026-12-08
related: [QA-budgets, QA-dod, OPS-release-process, PROD-case-analysis]
---

# ADR-0010: Third-party scripts and consent

## Context

- Case fact: plugins and GTM/pixels degrade Core Web Vitals and SEO.
- The tags belong to other departments (assumption: Marketing, Data, Media), so this is governance as much as code.
- Verified: LCP 2.5 s, INP 200 ms and CLS 0.1 at p75 (external verification Q25). Verified: Consent Mode v2 added `ad_user_data` and `ad_personalization`; server-side tagging needs a self-hosted server container with hosting cost (external verification Q24).
- Assumption: a consent management platform and a privacy regime exist; regulation is not stated in the case and we do not invent it (assumption 24).

## Decision

1. **Inventory with owners.** Every tag and pixel is listed (name, purpose, owner in Marketing, Data or Media, consent category, load cost, last review). The inventory lives in the repo and is reviewed each quarter.
2. **Consent mode.** Marketing and analytics tags respect consent state; Consent Mode v2 signals are set before tags load; denied consent prevents loading, or sends only the cookieless signals the owner approves.
3. **GTM off the critical path.** GTM and vendor tags load through `next/script` after the interaction-critical path (not before LCP or form readiness), never in the document head as blocking scripts.
4. **Budget gate.** The third-party budget in [performance and SEO budgets](../80-quality/performance-and-seo-budgets.md) is enforced in CI with Lighthouse CI; a new tag must have an owner and a measured cost to merge.
5. **Server-side tagging as a later option.** Evaluate in quarter 2 after measuring the actual tag payload, weighing the cost and operation of a self-hosted server container.
6. **Nothing removed without owner sign-off.** Dead tags are proposed for removal with evidence (no recent fires, no reports using the data); the owner signs off before removal, with a rollback path (re-enable in GTM).

## Alternatives considered

| Option | Why not |
| --- | --- |
| Silent removal of tags by engineering | Breaks attribution, damages trust with the owners |
| Leave tags as they are and optimize only our code | Misses the stated pain; tags are a large share of the cost |
| Server-side tagging immediately | Extra hosted component and cost before we have measured the benefit |
| Remove GTM and hard-code tags | Takes control away from Marketing and slows their changes |
| No budget gate, rely on field data only | Regressions found after release instead of before |

## Consequences

- Positive: performance and attribution are managed together; regressions are caught before release.
- Positive: owners have a clear sign-off role.
- Negative: tag owners must engage on the inventory (a dependency on the client's departments).
- Negative: deferring tags may change how some pixels attribute; owners must validate.
- Follow-ups: obtain the tag inventory in week 1; baseline tag payload; decide on server-side tagging after measuring.
