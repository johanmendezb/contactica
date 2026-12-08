---
id: ADR-0002-headless-cms-directus
type: decision
title: "Headless CMS: Directus on PostgreSQL"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [ARCH-target-architecture, ARCH-external-verification]
---

# ADR-0002: Headless CMS: Directus on PostgreSQL

## Context
Case fact: structural changes and CRM lead forms are slow and regression-prone on WordPress. We need editorial roles, a content model engineering can version, and webhooks for publishing. Verified: Directus v12 uses the Monospace Sustainable Core License (MSCL), not BSL 1.1; free full use applies only under the Open Innovation Grant (fewer than 50 employees and under US $5M revenue); the free Core tier caps at 3 seats, 25 collections and 5 flows with no SSO (external verification Q2, Q9).

## Decision
Use Directus 12 on PostgreSQL as the CMS, pinned to an exact 12.x tag. It is SQL-first, so the data model is inspectable as tables; roles and flows cover editorial permissions and publish webhooks. **License gate:** the client is assumed to be above the Grant thresholds (Assumption), so a commercial Team or Enterprise license is confirmed in week 1 before the build commits. Without it the demo stays within Core limits and SSO is unavailable. Content lives in the `content` database, separate from the Flyway-owned `leads` database.

## Alternatives considered
- Keep WordPress as a headless CMS: keeps the plugin and regression problem that motivated the work.
- Strapi, Payload or similar self-hosted CMS: viable, but not shown to fit the SQL-first model better; a spike can reopen this if the license gate fails.
- SaaS CMS (Contentful or similar): adds a vendor and per-seat cost, and moves content outside the provider-managed perimeter.

## Consequences
Positive: modeled content, editor roles, flows for revalidation. Negative: license cost and procurement lead time; Many-to-Any block permissions need a spike (external verification Q7); preview and versioning tiers must be confirmed. Follow-up: license decision, Environment Sync versus bootstrap script for permissions and flows.

## Status
Proposed.

## Related
[Target architecture](../40-architecture/target-architecture.md), [external verification](../40-architecture/external-verification.md)
