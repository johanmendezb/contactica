---
id: ARCH-availability
type: architecture
title: "Availability and zero downtime"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [ARCH-target-architecture, ARCH-edge-routing, ADR-0012-availability-layers, ADR-0009-release-strategy-and-rollback]
---

# Availability and zero downtime

Zero downtime is built in layers inside one cloud, not promised by a single mechanism (Decision, [ADR-0012](../90-decisions/ADR-0012-availability-layers.md)).

## The five layers

1. **Migration:** strangler fig at Front Door, per slice, reversible by route flip ([edge routing](edge-routing-and-coexistence.md)).
2. **Releases:** blue/green inside AKS for high-risk releases; rolling update for the rest.
3. **Infrastructure failure:** AKS over 3 availability zones, zone-redundant PostgreSQL HA (failover 60 to 120 seconds, no data loss; Verified: external verification Q19), zone-redundant Redis, Front Door health probes.
4. **Last resort:** static fallback origin in Blob as a lower-priority origin of the same group.
5. **Rejected:** multi-cloud blue/green (below).

## Failure to layer

| Failure | Layer that absorbs it | User impact | Recovery |
| --- | --- | --- | --- |
| Bad web release | 2 (blue stays up) | None to brief | Weight back to blue, seconds |
| Bad migrated slice | 1 | Slice-specific | Route flip to WordPress via IaC, minutes |
| Pod or node crash | 3 (replicas, PDB) | None | Kubernetes reschedules |
| Zone outage | 3 | Possible seconds of errors | Other zones serve; DB failover 1 to 2 minutes |
| AKS origin down | 4 | Static pages only; leads via phone or WhatsApp | Front Door fails back when probes pass |
| Directus down | 3 plus caching | Published pages keep serving; no editing | Restart or rollback cms ([rendering](rendering-and-caching.md)) |
| CRM down | Outbox | None visible; lead delayed | Worker retries, dead letter reviewed |
| Front Door or WAF misconfiguration | None of the above; edge governance | Possible full outage | Redeploy last-known-good IaC, up to about 20 minutes for WAF |

Layer 4 does not help when the edge itself fails, which is the case P0; that risk is handled by edge change governance and contract tests (Decision D-12).

## Blue/green inside AKS

- Two Deployments, `web-blue` and `web-green`, behind a Gateway API HTTPRoute with weighted backend refs.
- Green is deployed and smoke-tested on an internal preview hostname (separate HTTPRoute rule).
- Switch by weight: 0 to 100, or 10, 50, 100 for high-risk releases.
- Blue stays up through the observation window; rollback is setting the weight back.
- Both colors share the same databases, so migrations follow expand/contract and every release is N-1 compatible: version N works with the schema of N-1 and N+1 writers.

## Rolling default (low-risk releases)

`maxUnavailable: 0`, `maxSurge: 25%`, startup and readiness probes, PodDisruptionBudget (`minAvailable` at least 1 of 2), `terminationGracePeriodSeconds` longer than in-flight requests, a `preStop` delay so the Gateway drains before SIGTERM, and graceful shutdown in Node.

## Probes

| Workload | Readiness | Liveness | Note |
| --- | --- | --- | --- |
| web | `/api/health` checks that the process can serve and reach required config | Same path, shallow only | Readiness must not fail on a CRM outage; it never calls the CRM |
| cms | `/server/ping` | `/server/ping` | `/server/health` needs authentication (Verified: external verification Q8) |
| lead-worker | Process-level heartbeat | Same | No HTTP port required |

## Rejected: multi-cloud blue/green

Rejected because: a shared database on a third provider remains a single point of failure; every query pays cross-provider latency; egress adds cost; a second security and compliance perimeter is added for a financial client; and the case already shows one provider is a coordination bottleneck, so two would worsen it. Multi-region active/passive in Azure is the quarter 2 option only if the agreed SLO or RTO requires it.

## Proposed SLIs and SLOs (proposal for discussion)

Targets are illustrative starting points, not client commitments (Assumption: the client has stated no SLA).

| SLI | Measure | Illustrative starting point |
| --- | --- | --- |
| Critical route availability | Successful external synthetic checks on home, product, form | 99.9% monthly |
| Lead acceptance success rate | Accepted submissions over valid submissions | 99.95% |
| Outbox age p95 | Time from accepted to delivered | Under 5 minutes |
| Core Web Vitals p75 | LCP, INP, CLS from field data | LCP 2.5 s, INP 200 ms, CLS 0.1 (Verified: external verification Q25) |
