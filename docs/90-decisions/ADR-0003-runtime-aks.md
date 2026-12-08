---
id: ADR-0003-runtime-aks
type: decision
title: "Runtime: AKS with Gateway API ingress"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [ARCH-target-architecture, ARCH-availability, ADR-0012-availability-layers]
---

# ADR-0003: Runtime: AKS with Gateway API ingress

## Context
Three workloads (web, cms, lead-worker) plus managed Redis and PostgreSQL, in Azure, applied by an external provider. The provider needs a reviewable, provider-neutral artifact. Verified: ingress-nginx ended maintenance in March 2026 and Microsoft ends managed NGINX support in November 2026; Gateway API is the stated long-term standard (external verification Q17). Azure Container Apps offers revisions, labels and weighted traffic splitting (external verification Q20).

## Decision
Run on AKS: one cluster per environment, at most 2 node pools, 3 availability zones, no mesh. Ingress through Gateway API with Application Gateway for Containers (the app routing add-on Gateway API is the fallback if its cost is not justified). Decided on technical merits: declarative manifests rendered with immutable image digests, native rolling updates with probes and PodDisruptionBudgets, instant ReplicaSet rollback, HTTPRoute weights for blue/green, NetworkPolicies to isolate the CMS admin, and one platform for all three workloads.

## Alternatives considered
- Azure Container Apps: simpler and has built-in revisions and traffic splitting, a fair option. Rejected because fine-grained network isolation, ingress options and the manifest-based artifact the provider reviews fit AKS better; revisit if operating AKS proves too costly for the team.
- ingress-nginx or managed NGINX add-on: end of support.
- App Service or VMs: weaker fit for blue/green and multi-workload scheduling.
- Service mesh: no east-west policy need for three workloads.

## Consequences
Positive: portable manifests, strong release primitives. Negative: more to operate than Container Apps, node patching and upgrades fall to the provider, Gateway API with Application Gateway for Containers adds Azure cost. Follow-up: cost estimate and provider capability check.

## Status
Proposed.

## Related
[Target architecture](../40-architecture/target-architecture.md), [Availability](../40-architecture/availability-and-zero-downtime.md)
