---
id: ADR-0009-release-strategy-and-rollback
type: decision
title: "Release strategy and rollback"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-09
related: [OPS-release-process, ARCH-feature-flags, ADR-0014-feature-flags, ARCH-availability, ARCH-edge-routing, ADR-0012-availability-layers]
---

# ADR-0009: Release strategy and rollback

## Context
Every production release needs formal approval and coordination with the provider (Case fact). The case P0 was triggered by a provider edge change. Verified: Front Door has no documented built-in rollback, WAF changes take up to about 20 minutes, and Flyway undo is a paid feature (external verification Q15, Q16, Q22).

## Decision
One strategy for the public web (Next.js): **blue/green with a single atomic switch**. Green is deployed next to blue and verified in production through an internal preview hostname (smoke tests and edge contract tests) before any user traffic. Then the provider switches the HTTPRoute backend from blue to green in one approved change. Blue keeps running through the observation window (for example 60 minutes): rollback is switching the backend back, in seconds, with no redeploy. After the window, blue is scaled to zero. There are no weighted percentages and no stepped traffic shifts. Every web release uses this same switch; the risk class changes only the observation window and the approvals.

Directus (cms) and the lead-worker use the plain Kubernetes rolling update (`maxUnavailable: 0`, probes, PodDisruptionBudget). That is the platform default for workloads that are not on the public request path, not a second release strategy.

Migration slices (WordPress to Next.js) stay route flips at Front Door: that is the strangler fig mechanism, not a release strategy. Application rollback is independent of database rollback: expand/contract migrations, N-1 compatibility, forward-only Flyway with a fix-forward runbook. Edge changes are releases with contract tests and a last-known-good IaC version.

Cost and audit (Decision): in one cluster only the web pods are duplicated, and only during the observation window; databases are shared (safe thanks to expand/contract and N-1 compatibility); the audit trail is one change record with two events (the switch and, if needed, the switch back). What is expensive and hard to audit is blue/green across clouds or providers with a shared database, rejected in [ADR-0012](ADR-0012-availability-layers.md) and still rejected.

## Amendment 2026-12-09: release classes
History: the default is unchanged. Blue/green with a single switch stays the default strategy for the public web. What changes is that the strategy is chosen by the **release class** declared in the delivery package (`release.json`, field `release_class`) and approved in the change request, instead of one strategy for every release. Decision.

| Class | Examples | Strategy | Rollback | Provider steps |
| --- | --- | --- | --- | --- |
| `standard` (default) | New feature, dependency upgrade | Blue/green single switch, verified via the preview hostname before traffic | Switch back to blue, seconds | 1 change |
| `low-risk-patch` | Copy or style change, minor dependency patch. No schema change, no flag change, no behavior change, proven by gates (contract tests unchanged, no migration files, no `flags.yaml` diff) | Rolling update of the active color (`maxUnavailable: 0`, `maxSurge: 25%`) | `kubectl rollout undo`, minutes | 1 change, cheaper and faster |
| `hotfix` | Fix during a P0 or P1 | Expedited blue/green: smoke tests on the preview host only, short observation window | Switch back to blue, seconds (in case the fix is wrong) | 1 change with emergency approval |
| `high-uncertainty-feature` | New quote simulator, wallet or payment integration | Blue/green deploy with the feature OFF (dark), then progressive exposure by feature flag: internal users, 5%, 25%, 100% (OpenFeature targeting, App Configuration percentage filter) | Turn the flag off, no deploy | 0 to progress: we control exposure |
| `schema-change` | Add or rename a column | Expand/contract across releases, each release `standard` | Deploy the N-1 compatible version | Per class |
| `edge-change` (provider) | WAF or CDN rule | Detection mode first, plus edge contract tests | Redeploy the previous IaC version | Provider |
| `cms-worker` | Any change to Directus or the lead-worker | Rolling update (platform default) | `kubectl rollout undo` | 1 change |

Rules (Decision):
- **Who declares and who approves:** the engineer preparing the package declares the class; the tech lead and the provider change approver approve it in the change request.
- **Misclassification guard:** CI job `scripts/check-release-class.mjs` validates the declared class against the diff. `low-risk-patch` is rejected if migrations, `flags/flags.yaml`, the Directus snapshot, API contracts or the lead contract changed; `hotfix` requires an incident id.
- **Feature-level canary, not infrastructure canary:** progressive exposure of a risky feature (internal users, 5%, 25%, 100%) is done by feature flag ([ADR-0014](ADR-0014-feature-flags.md)). Every step is ours to take, audited per flag and reversible without a deploy. An infrastructure canary (weighted traffic split) stays **not adopted in quarter 1**: every percentage step would be a provider change and an approval. Adoption criteria for later: sustained traffic per route, mature telemetry and automated analysis (Argo Rollouts or Flagger).
- Rolling for `low-risk-patch` is acceptable only because the gates prove the change cannot alter data shape, flags or behavior; rollback is minutes instead of seconds, which is the price of one fewer duplicated pod set and a faster change.

## Alternatives considered
- **Rolling update for the public web as the default:** rejected (it is allowed only for the `low-risk-patch` class above). Users reach the new version before it is verified in production, and rollback is another rollout (minutes, under load), not a switch.
- **Infrastructure canary (weighted traffic split): not adopted in quarter 1.** Reading a 5 percent signal needs sustained traffic volume per route and automated analysis tooling (for example Argo Rollouts or Flagger). It also needs several traffic steps that the provider would have to operate and approve one by one, which multiplies change records with a provider that is already the bottleneck. Future option only if traffic and telemetry maturity justify it.
- **Recreate deployments:** downtime.
- **Database undo scripts:** paid in Flyway and unreliable for data.

## Consequences
Positive: verification before any user traffic, instant rollback, one strategy and one change record per release. Negative: temporary duplicate web capacity; expand/contract discipline slows schema changes; blue and green share databases so compatibility must be tested in CI. Follow-up: rollback runbook rehearsed in staging.

## Status
Proposed.

## Related
[Availability](../40-architecture/availability-and-zero-downtime.md), [Edge routing](../40-architecture/edge-routing-and-coexistence.md)
