# Contactica Web Platform Modernization

[![CI](https://github.com/johanmendezb/contactica/actions/workflows/ci.yml/badge.svg)](https://github.com/johanmendezb/contactica/actions/workflows/ci.yml)
[![Release](https://github.com/johanmendezb/contactica/actions/workflows/release.yml/badge.svg)](https://github.com/johanmendezb/contactica/actions/workflows/release.yml)
[![Edge contract](https://github.com/johanmendezb/contactica/actions/workflows/edge-contract.yml/badge.svg)](https://github.com/johanmendezb/contactica/actions/workflows/edge-contract.yml)

A proposal, with a working vertical slice, to modernize the main portal and microsites of a
financial-services client (never named here). Today they run on monolithic WordPress, hosted on Azure by an
external infrastructure provider: plugins and tag managers degrade Core Web Vitals and SEO, and every new CRM
lead form or structural change is slow and regression-prone. The client tolerates no lost leads and no
unannounced downtime, and our team has no direct server or real-time log access, so every production release
needs formal approval and coordination with the provider. The plan is a Next.js frontend with a Directus CMS
on PostgreSQL behind Azure Front Door and WAF, validated by GitHub Actions, which produces a versioned,
provider-agnostic delivery package (image digests, manifests, migrations, evidence, runbooks) that the
provider applies.

## What is in this repo

| Area | Where | What it holds |
| --- | --- | --- |
| Docs (source of truth) | [`docs/`](docs/README.md) | Case analysis, architecture, data, operations, quality, specs, state |
| Decisions | [`docs/90-decisions/`](docs/90-decisions/README.md) | ADR-0001 to ADR-0014 |
| Web | [`apps/web`](apps/web) | Next.js (App Router) with ISR, SEO, lead form and API |
| CMS | [`apps/cms`](apps/cms) | Directus snapshot (24 collections), bootstrap and seed scripts |
| Lead pipeline | [`apps/lead-worker`](apps/lead-worker), [`apps/mock-crm`](apps/mock-crm), [`db/leads`](db/leads) | Outbox worker, CRM stub, Flyway migrations |
| Shared packages | [`packages/`](packages) | Lead contract (zod), feature flags (OpenFeature) |
| Infra | [`infra/k8s`](infra/k8s), [`infra/bicep`](infra/bicep) | Kustomize base and overlays, Bicep skeleton |
| CI/CD | [`.github/workflows`](.github/workflows) | CI, release (build, scan, SBOM, package), edge contract |
| Tests | [`tests/edge-contract`](tests/edge-contract), [`apps/web/e2e`](apps/web/e2e) | Edge contract suite, Playwright journeys |
| AI harness | [`.claude/`](.claude) | Hub-and-spoke agents, commands, skills, safety hooks |
| Presentation | [`presentation/`](presentation/README.md) | 12-slide deck (ES and EN) as PPTX and PDF, run of show |

## 60-second tour

1. [Case analysis](docs/10-product/case-analysis.md): what is asked, the risks, and our positions.
2. [Target architecture](docs/40-architecture/target-architecture.md): Front Door, AKS, Next.js, Directus, PostgreSQL.
3. [Release classes and availability](docs/40-architecture/availability-and-zero-downtime.md): how each kind of change ships with minimal risk.
4. [Lead pipeline spec](docs/60-specs/SPEC-lead-pipeline.md): transactional outbox, idempotency, no lost leads.
5. [Delivery package](docs/70-operations/delivery-package.md): what the provider receives and applies, and how rollback works.
6. [P0 incident runbook](docs/70-operations/runbooks/p0-incident-runbook.md): the first 15 minutes without server access.
7. [AI harness](docs/30-team-and-ai/agent-topology-and-harness.md): hub-and-spoke agents, pinned models, human approval.

## Run the demo locally

Prerequisites: Docker with Compose v2, Node 20 or newer, pnpm 10 (`corepack enable`), `curl`.

```bash
pnpm install
cp .env.example .env     # local throwaway values, no secrets
pnpm demo:up             # Postgres, Redis, Directus, Flyway, seed, then web, lead worker and mock CRM
bash scripts/demo.sh     # lead capture, CRM outage and recovery, delivery flag off and on, idempotent replay, package
pnpm demo:down           # stop the application containers
```

The demo uses ports 3000, 4010, 4020, 5432, 6379 and 8055 (override in `.env`). Walkthrough:
[demo runbook](docs/60-specs/demo-runbook.md).

## Key decisions

- [ADR-0001](docs/90-decisions/ADR-0001-knowledge-architecture.md): docs are the project memory and source of truth.
- [ADR-0002](docs/90-decisions/ADR-0002-headless-cms-directus.md): Directus on PostgreSQL as the headless CMS.
- [ADR-0003](docs/90-decisions/ADR-0003-runtime-aks.md): AKS with Gateway API ingress (Container Apps considered).
- [ADR-0004](docs/90-decisions/ADR-0004-edge-coexistence-strangler-fig.md): strangler fig at Front Door, WordPress and new stack coexist.
- [ADR-0005](docs/90-decisions/ADR-0005-schema-ownership.md): Directus owns content schema, Flyway owns lead tables.
- [ADR-0006](docs/90-decisions/ADR-0006-lead-capture-outbox.md): lead capture through a transactional outbox.
- [ADR-0007](docs/90-decisions/ADR-0007-rendering-strategy.md): static and ISR rendering with tag revalidation.
- [ADR-0008](docs/90-decisions/ADR-0008-ci-github-actions-delivery-package.md): GitHub Actions validation, provider-agnostic delivery package.
- [ADR-0009](docs/90-decisions/ADR-0009-release-strategy-and-rollback.md): one release strategy with fast rollback.
- [ADR-0010](docs/90-decisions/ADR-0010-third-party-scripts-and-consent.md): third-party scripts only after consent.
- [ADR-0011](docs/90-decisions/ADR-0011-ai-agents-human-approval.md): AI agents with human approval and deterministic gates.
- [ADR-0012](docs/90-decisions/ADR-0012-availability-layers.md): availability in layers, zero-downtime by design.
- [ADR-0013](docs/90-decisions/ADR-0013-ai-harness-hub-and-spoke.md): hub-and-spoke AI harness with pinned models.
- [ADR-0014](docs/90-decisions/ADR-0014-feature-flags.md): feature flags, deploy is not release.

## CI in short

`ci.yml` runs on every push and pull request: docs check, flag registry gate, lint, typecheck, unit tests,
redirect map, then integration (Postgres, Redis, Flyway, Directus), web build and E2E. `release.yml` builds
the three images once, scans them, writes SBOMs and assembles the delivery package as an artifact. It pushes
and signs only when the repository variable `REGISTRY_PREFIX` is set; without it nothing is published.

## Scope and honesty

This is a proposal, not a production system. Nothing here runs in the client's Azure. Case facts, verified
facts, decisions and assumptions are labelled in the docs, and client facts that were not given (SLAs,
traffic, vendors, regulations) are marked as assumptions. Stubs: the CRM is a mock, the Bicep is a skeleton,
Azure App Configuration for flags is a stub, and Directus runs without a license key (collection-level
permissions only, so the web app filters on published status itself). Details: [`docs/state/STATUS.md`](docs/state/STATUS.md).
