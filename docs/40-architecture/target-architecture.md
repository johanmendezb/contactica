---
id: ARCH-target-architecture
type: architecture
title: "Target architecture"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [ARCH-system-context, ARCH-edge-routing, ARCH-availability, ARCH-rendering, ARCH-security, ADR-0002-headless-cms-directus, ADR-0003-runtime-aks]
---

# Target architecture

The design for the next quarter: one cloud (Azure), one cluster per environment, three workloads, managed data services. Labels: everything below is a Decision unless marked otherwise.

```mermaid
flowchart TB
  U[Visitors and crawlers] --> FD
  subgraph PROV[Provider-owned boundary]
    FD[Azure Front Door and WAF]
    WP[Legacy WordPress origin]
    BLOB[Static fallback origin in Blob]
    subgraph AKS[AKS cluster across 3 zones]
      GW[Gateway API via Application Gateway for Containers]
      WEBB[web Next.js blue]
      WEBG[web Next.js green]
      CMS[cms Directus]
      LW[lead-worker x2]
    end
    REDIS[(Managed Redis)]
    PG[(PostgreSQL Flexible Server)]
    MEDIA[(Blob Storage media)]
    KV[Key Vault]
    MON[Azure Monitor and App Insights]
  end
  FD -->|slugs not yet migrated| WP
  FD -->|migrated slugs| GW
  FD -.->|failover| BLOB
  GW --> WEBB
  GW -.->|one switch| WEBG
  WEBB --> CMS
  WEBG --> CMS
  WEBB --> REDIS
  CMS --> REDIS
  CMS -->|content DB| PG
  WEBB -->|leads DB| PG
  LW -->|leads DB outbox| PG
  CMS --> MEDIA
  KV -.->|Workload Identity CSI| AKS
  AKS -.-> MON
  LW --> CRM[CRM]
  subgraph ENGB[Engineering-owned boundary]
    PKG[Delivery package: digests, manifests, migrations, IaC, runbooks]
  end
  PKG -.->|applied by provider| PROV
```

The boundary is organizational, not network: engineering owns what is in the package and its contracts; the provider owns who applies it and the credentials (Case fact on access, Decision on the split).

## Components

| Component | Responsibility | Owner | Why it exists (problem solved) |
| --- | --- | --- | --- |
| Azure Front Door + WAF | Single public entry, routing, TLS, WAF | Provider (config as our IaC) | Migrating without DNS cutover; one reversible switch per slice |
| Legacy WordPress origin | Serves paths not yet migrated | Provider | Big-bang rewrite risk |
| Static fallback origin (Blob) | Pre-rendered critical pages and static lead contact page | Shared | AKS origin outage must not blank the site |
| AKS + Gateway API (Application Gateway for Containers) | Runtime, in-cluster routing and the blue/green switch | Provider runs, engineering defines manifests | Blue/green single switch and rolling updates for non-web workloads; ingress-nginx is retired (Verified: external verification Q17) |
| web (Next.js 16, blue and green Deployments) | Rendering, forms endpoint, revalidate endpoint | Engineering | Core Web Vitals and SEO regressions from plugins; instant release rollback |
| cms (Directus 12) | Content model, editorial roles, flows, preview | Engineering | Slow, regression-prone structural changes; forms as content |
| lead-worker (2 replicas) | Delivers outbox rows to the CRM with retries | Engineering | A CRM outage must never lose an accepted lead |
| Managed Redis | Shared Next.js cache, Directus cache and rate limits | Provider runs | Per-pod caches diverge on revalidation (Verified: external verification Q11, Q8) |
| PostgreSQL Flexible Server, DBs `content` and `leads` | Directus data and Flyway-owned lead data | Provider runs, engineering owns schema | No two tools on the same objects; PII isolation (Verified: external verification Q4, Q19) |
| Blob Storage (media) | Directus asset storage | Provider runs | Stateless pods; media survives restarts |
| Key Vault + Workload Identity | Secrets without credentials in manifests | Provider | No secrets in repo or images (Verified: external verification Q18) |
| Azure Monitor / App Insights | Telemetry, availability tests | Provider, read-only to engineering | No real-time server access (Case fact) |
| CRM | System of record for leads | Client (Assumption) | Business requirement |

## What we deliberately do not use

| Option | Reason |
| --- | --- |
| Service mesh | Three workloads and no east-west policy need; adds operational load a team of three cannot carry |
| Multi-cluster | One cluster per environment with 3 zones meets the stated need; second cluster doubles provider coordination |
| Microservices | Three cohesive workloads match the team; more services only add contracts |
| Azure Service Bus in Q1 | One consumer (CRM) is served by the Postgres outbox; upgrade path documented when consumers multiply |
| Multi-cloud | Shared database stays a single point of failure and adds a second provider to coordinate; see [availability](availability-and-zero-downtime.md) |
| ingress-nginx | Maintenance ended March 2026 (Verified: external verification Q17) |
