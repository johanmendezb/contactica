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
Default is a rolling update (probes, `maxUnavailable: 0`, `maxSurge: 25%`, PodDisruptionBudget, graceful shutdown). High-risk releases use blue/green inside AKS with HTTPRoute weights and an observation window; the first go-live of a slice also uses the edge route flip. Application rollback is independent of database rollback: expand/contract migrations, N-1 compatibility, forward-only Flyway with a fix-forward runbook. Edge changes are releases with contract tests and a last-known-good IaC version. No canary until telemetry can read it.

## Alternatives considered
- Canary for every release: needs telemetry maturity we will not have in quarter 1.
- Recreate deployments: downtime.
- Database undo scripts: paid in Flyway and unreliable for data.
- Blue/green for everything: doubles capacity and ceremony for low-risk changes.

## Consequences
Positive: instant rollback for risky releases, simple default. Negative: expand/contract discipline slows schema changes; blue and green share databases so compatibility must be tested in CI. Follow-up: rollback runbook rehearsed in staging.

## Status
Proposed.

## Related
[Availability](../40-architecture/availability-and-zero-downtime.md), [Edge routing](../40-architecture/edge-routing-and-coexistence.md)
