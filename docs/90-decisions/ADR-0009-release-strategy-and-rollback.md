---
id: ADR-0009-release-strategy-and-rollback
type: decision
title: "Release strategy and rollback"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [ARCH-availability, ARCH-edge-routing, ADR-0012-availability-layers]
---

# ADR-0009: Release strategy and rollback

## Context
Every production release needs formal approval and coordination with the provider (Case fact). The case P0 was triggered by a provider edge change. Verified: Front Door has no documented built-in rollback, WAF changes take up to about 20 minutes, and Flyway undo is a paid feature (external verification Q15, Q16, Q22).

## Decision
One strategy for the public web (Next.js): **blue/green with a single atomic switch**. Green is deployed next to blue and verified in production through an internal preview hostname (smoke tests and edge contract tests) before any user traffic. Then the provider switches the HTTPRoute backend from blue to green in one approved change. Blue keeps running through the observation window (for example 60 minutes): rollback is switching the backend back, in seconds, with no redeploy. After the window, blue is scaled to zero. There are no weighted percentages and no stepped traffic shifts. Every web release uses this same switch; the risk class changes only the observation window and the approvals.

Directus (cms) and the lead-worker use the plain Kubernetes rolling update (`maxUnavailable: 0`, probes, PodDisruptionBudget). That is the platform default for workloads that are not on the public request path, not a second release strategy.

Migration slices (WordPress to Next.js) stay route flips at Front Door: that is the strangler fig mechanism, not a release strategy. Application rollback is independent of database rollback: expand/contract migrations, N-1 compatibility, forward-only Flyway with a fix-forward runbook. Edge changes are releases with contract tests and a last-known-good IaC version.

Cost and audit (Decision): in one cluster only the web pods are duplicated, and only during the observation window; databases are shared (safe thanks to expand/contract and N-1 compatibility); the audit trail is one change record with two events (the switch and, if needed, the switch back). What is expensive and hard to audit is blue/green across clouds or providers with a shared database, rejected in [ADR-0012](ADR-0012-availability-layers.md) and still rejected.

## Alternatives considered
- **Rolling update for the public web:** rejected. Users reach the new version before it is verified in production, and rollback is another rollout (minutes, under load), not a switch.
- **Canary: not adopted.** Reading a 5 percent signal needs sustained traffic volume per route and automated analysis tooling (for example Argo Rollouts or Flagger). It also needs several traffic steps that the provider would have to operate and approve one by one, which multiplies change records with a provider that is already the bottleneck. Future option only if traffic and telemetry maturity justify it.
- **Recreate deployments:** downtime.
- **Database undo scripts:** paid in Flyway and unreliable for data.

## Consequences
Positive: verification before any user traffic, instant rollback, one strategy and one change record per release. Negative: temporary duplicate web capacity; expand/contract discipline slows schema changes; blue and green share databases so compatibility must be tested in CI. Follow-up: rollback runbook rehearsed in staging.

## Status
Proposed.

## Related
[Availability](../40-architecture/availability-and-zero-downtime.md), [Edge routing](../40-architecture/edge-routing-and-coexistence.md)
