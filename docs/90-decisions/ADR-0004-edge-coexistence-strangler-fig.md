---
id: ADR-0004-edge-coexistence-strangler-fig
type: decision
title: "Edge coexistence: strangler fig at Front Door"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [ARCH-edge-routing, ARCH-target-architecture]
---

# ADR-0004: Edge coexistence: strangler fig at Front Door

## Context
Case fact: WordPress serves the portal and microsites and production is controlled by a provider. A big-bang rewrite or DNS cutover risks SEO and availability. Verified: Front Door routes by host and path to origin groups, rule sets can override origins, Standard and Premium have no documented built-in configuration rollback, and classic retires 2027-03-31 (external verification Q15).

## Decision
Azure Front Door Standard or Premium stays the single public entry. Path routes (host routes for microsites) send migrated slices to the `og-next` origin group and everything else to `og-wordpress`. Each slice follows inventory, build, shadow validation, route flip, observation window, route retirement. Routes live as versioned IaC delivered in the package; rollback is redeploying the previous version. One origin per URL, self-referencing canonicals, redirects kept at least 12 months.

## Alternatives considered
- DNS cutover per site: slow to roll back, all-or-nothing per site.
- Big-bang rewrite: no incremental proof, high SEO risk.
- Reverse proxy inside AKS in front of WordPress: another hop to own and a new single point of failure.

## Consequences
Positive: reversible per slice, no downtime by construction. Negative: depends on the provider applying IaC quickly, propagation takes minutes, two stacks run in parallel for the migration. Follow-up: edge contract tests after every edge change.

## Status
Proposed.

## Related
[Edge routing](../40-architecture/edge-routing-and-coexistence.md)
