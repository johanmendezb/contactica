---
id: OPS-environments
type: operations
title: "Environments"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [OPS-raci, OPS-ci-cd, OPS-delivery-package, ARCH-availability, ARCH-edge-routing, PROD-case-analysis]
---

# Environments

Labels: **Case fact**, **Decision** (ours), **Assumption** (to validate with the client). Case fact: the client's production runs on Azure managed by an external provider, and our team has no direct server access. Everything below is therefore a split between what we run ourselves (local, preview, CI) and what the provider runs (dev, staging, production in the provider's Azure).

## Environment ladder

| Environment | Purpose | Runs on | Owner | Deploys by | Edge shape | Indexed by search engines |
| --- | --- | --- | --- | --- | --- | --- |
| Local | Daily development | `docker compose` on the developer machine | Each engineer | `pnpm dev` / compose | none | no |
| Preview per PR (optional) | Review of a PR by product and design | Ephemeral namespace or container, destroyed on PR close | Engineering lead | GitHub Actions (our side) | none | no (`noindex`, basic auth) |
| Dev | Integration of merged work, shared by the team | Provider's Azure (assumption) or our CI runner stack | Engineering lead (content and config), provider (infrastructure) | Provider applies the package, or CI for a non-provider dev | optional | no |
| Staging | Production-like rehearsal of the exact delivery package, including rollback | Provider's Azure, same topology as production | Provider (infrastructure), Engineering lead (what is deployed) | Provider applies the package | Same Front Door + WAF configuration shape as production (same IaC module, different parameters) | no (`noindex` header plus robots disallow) |
| Production | Real traffic | Provider's Azure | Provider | Provider applies the package after formal approval | Front Door + WAF | yes |

Decision: preview per PR is optional because a team of three (lead, 1 Mid, 1 Junior) must not carry a platform of ephemeral clusters. Where it exists it is a container plus an ephemeral Postgres started by CI, not a cluster.

Assumption: the provider can create a dev and a staging environment that mirror production (risk R12 in the [case analysis](../10-product/case-analysis.md)). If staging does not exist, creating it is the first ask to the provider, because the rollback rehearsal in the [pipeline](ci-cd-pipeline.md) depends on it.

## What "production-like" means for staging

| Aspect | Rule |
| --- | --- |
| Topology | Same three workloads (web, cms, lead-worker), same replica counts as production where cost allows (at least 2 replicas of web to exercise ISR across pods), same probes and PodDisruptionBudgets |
| Edge | Same IaC module for Front Door and WAF as production, with environment parameters. An edge change is applied to staging first (see [edge change governance](edge-change-governance.md)) |
| Database engines | Same PostgreSQL major version, same Flyway and Directus versions |
| Redis | Same tier family (zone redundancy may be off to save cost) |
| Config | Same configuration keys; values differ. Secrets come from the environment's own Key Vault via workload identity |
| Robots | `noindex` on every response and a restrictive `robots.txt`, verified by the SEO checks in [performance and SEO budgets](../80-quality/performance-and-seo-budgets.md) |
| Image | The exact image digest that will go to production. Never rebuilt per environment |

## Data in each environment

Decision: no production personal data (PII) outside production. Lead data is the sensitive set (name, email, phone, consent records).

| Environment | Content (Directus) | Leads database | Rule |
| --- | --- | --- | --- |
| Local | Seed fixtures in git plus a small anonymized content sample | Empty schema plus synthetic leads from a generator | No dumps from any shared environment |
| Preview | Seed fixtures | Ephemeral, synthetic | Destroyed with the PR |
| Dev | Seed fixtures, plus migrated content sample | Synthetic only | Reset allowed at any time |
| Staging | Migrated content (public content is not PII) refreshed from production on request | Synthetic only, test leads flagged `is_test = true` and routed to a CRM sandbox or a stub | No production lead is ever copied down |
| Production | Real | Real | Access limited to the provider and named client roles; engineering has read-only telemetry, not data access |

Assumption: the CRM offers a sandbox or test campaign. If not, the CRM adapter in non-production environments points to a stub, and the single test-lead check through the real production edge uses a clearly marked test identity agreed with the client (see [observability](observability.md)).

## Promotion path

```mermaid
flowchart LR
  L[Local] --> PR[PR checks and optional preview]
  PR --> M[Merge to main]
  M --> B[Build once, sign, SBOM]
  B --> S[Staging: apply package, smoke, E2E, rollback rehearsal]
  S --> A{Release approval}
  A --> P[Production: provider applies package]
```

The same artifact moves left to right. Only configuration values change between environments (see [delivery package](delivery-package.md)).

## Ownership summary

Detailed responsibilities are in [ownership and RACI](ownership-raci.md). In short: engineering owns what is built and what is in the package; the provider owns where it runs and production credentials; the client owns approval and the business verification of leads.
