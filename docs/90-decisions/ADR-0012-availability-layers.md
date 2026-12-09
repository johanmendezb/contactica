---
id: ADR-0012-availability-layers
type: decision
title: "Availability layers and zero-downtime strategy"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [ARCH-availability, ADR-0003-runtime-aks, ADR-0009-release-strategy-and-rollback]
---

# ADR-0012: Availability layers and zero-downtime strategy

## Context
The platform must survive releases, migrations and infrastructure faults without visible downtime, while one external provider controls production. No SLA is stated by the client (Assumption).

## Decision
Build zero downtime in five layers inside one cloud: (1) strangler fig per slice; (2) blue/green single switch in AKS as the default for web releases (strategy by release class, ADR-0009) (Directus and the lead-worker use the Kubernetes rolling default); (3) infrastructure redundancy: 3 zones, zone-redundant PostgreSQL HA and Redis, Front Door probes; (4) a static fallback origin in Blob at lower priority in the same origin group, with a static lead contact page; (5) multi-cloud is rejected. The fallback does not cover a Front Door or WAF failure; that is covered by edge change governance and IaC rollback. SLIs and SLOs are proposals for discussion.

## Alternatives considered
- Multi-cloud blue/green with a shared third-party database: the database stays a single point of failure, cross-provider latency on every query, egress cost, a second compliance perimeter for a financial client, and two providers to coordinate when one is already the bottleneck.
- Multi-region active/passive in Azure: deferred to quarter 2 or later, only if the agreed SLO or RTO requires it.
- Single layer (release strategy only): does not cover migration or infrastructure faults.

## Consequences
Positive: each failure class has an owner layer and a recovery path. Negative: static fallback needs a snapshot pipeline and a freshness policy; zone redundancy raises Azure cost. Follow-up: agree SLOs with the client, rehearse failover.

## Status
Proposed.

## Related
[Availability](../40-architecture/availability-and-zero-downtime.md)
