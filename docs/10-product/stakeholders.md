---
id: PROD-stakeholders
type: product
title: "Stakeholders"
status: draft
confidence: assumption
sources: [docs/10-product/case-brief.md, docs/10-product/case-analysis.md]
verified_at: n/a
updated: 2026-12-08
related: [PROD-goals-scope, PROD-quarter-roadmap, TEAM-ownership]
---

# Stakeholders

The groups come from the case (VP of Marketing, Data, Analytics, Media, management, provider, technical team). Their needs and the cadence are our Assumptions to validate in week 1.

| Stakeholder | Needs from the project | Needs from the presentation | Cadence |
| --- | --- | --- | --- |
| Client direction | Managed risk, protected revenue, clear asks and decisions | Business impact first, quarter plan, decisions required from them | Monthly steering; ad hoc during incidents |
| VP of Marketing | Rankings and leads protected, faster campaigns and forms, honest answers in a crisis | SEO protection plan, form speed, how P0 communication works | Weekly slice demo; 15-minute updates during an incident (Case fact) |
| Data, Analytics, Media | Attribution intact, tags governed, consent handled | Tag ownership and sign-off, performance budget, tracking continuity | Fortnightly tag review; sign-off before any removal |
| Client security and compliance | Controlled data flows, no production credentials in our hands, consent and residency respected | Security model, AI data rules, lead data handling | Review at each slice before release; approval of AI data rules |
| Infrastructure provider | Clear, complete, reversible release packages; fewer surprises; edge changes coordinated | Delivery package contents, edge contract tests, joint change calendar | Weekly provider sync; joint rehearsal before first go-live |
| Our team (Lead, Mid, Junior) | Clear ownership, a stable scope, docs as memory | Ownership model and agent controls | Weekly planning and risk review; retro per slice |

## What we ask of each group in week 1

- **Direction:** Directus license decision, scope order, release approval path.
- **Marketing, Data, Media:** tag owners, baselines, consent requirements.
- **Security and compliance:** data classification for leads, model retention terms.
- **Provider:** access model, staging, edge-as-code, read-only telemetry.

See [Quarter roadmap](quarter-roadmap.md) for the full list.
