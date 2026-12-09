---
id: META-index
type: meta
title: "Documentation index"
status: current
confidence: proposed
sources: [AGENTS.md]
verified_at: n/a
updated: 2026-12-07
related: [STATE-start, META-conventions, ADR-0001-knowledge-architecture]
---

# Documentation index

Contactica Web Platform Modernization is a proposal to move a client's WordPress portal and microsites
to a Next.js frontend with a Directus CMS on Azure, fronted by Azure Front Door and WAF, with a CI
pipeline that hands a versioned delivery package to the infrastructure provider that controls production.

## Where to start

| You are | Read first |
| --- | --- |
| Product or business reader | [10-product](10-product/README.md) |
| Engineer | [40-architecture](40-architecture/README.md), [50-data](50-data/README.md) |
| Operations | [70-operations](70-operations/README.md), [80-quality](80-quality/README.md) |
| Agent in a new chat | [START](state/START.md), then [STATUS](state/STATUS.md) |

## Folders

| Folder | Purpose |
| --- | --- |
| [00-meta](00-meta/README.md) | Rules of the docs |
| [10-product](10-product/README.md) | Case, analysis, scope, roadmap |
| [20-domain](20-domain/README.md) | Content domain and lead lifecycle |
| [30-team-and-ai](30-team-and-ai/README.md) | Ownership, AI agents, approval |
| [40-architecture](40-architecture/README.md) | System design and edge |
| [50-data](50-data/README.md) | Collections, ERD, schema ownership |
| [60-specs](60-specs/README.md) | Feature specs |
| [70-operations](70-operations/README.md) | Release, delivery package, runbooks |
| [80-quality](80-quality/README.md) | Tests, gates, budgets |
| [90-decisions](90-decisions/README.md) | ADRs |
| [state](state/START.md) | Session memory |

## Generated index

<!-- index:start -->

Total documents: 80

| Folder | Docs |
| --- | --- |
| (root) | 1 |
| [00-meta](00-meta/README.md) | 10 |
| [10-product](10-product/README.md) | 6 |
| [20-domain](20-domain/README.md) | 4 |
| [30-team-and-ai](30-team-and-ai/README.md) | 5 |
| [40-architecture](40-architecture/README.md) | 9 |
| [50-data](50-data/README.md) | 6 |
| [60-specs](60-specs/README.md) | 4 |
| [70-operations](70-operations/README.md) | 10 |
| [80-quality](80-quality/README.md) | 4 |
| [90-decisions](90-decisions/README.md) | 15 |
| [state](state/README.md) | 6 |

| Status | Docs |
| --- | --- |
| current | 19 |
| draft | 61 |

| Id | Title | Status | Path |
| --- | --- | --- | --- |
| META-folder-meta | Meta: rules of the docs | draft | [00-meta/README.md](00-meta/README.md) |
| META-conventions | Documentation conventions | current | [00-meta/conventions.md](00-meta/conventions.md) |
| META-frontmatter | Frontmatter schema | current | [00-meta/frontmatter.md](00-meta/frontmatter.md) |
| META-glossary | Glossary | current | [00-meta/glossary.md](00-meta/glossary.md) |
| META-maintenance | Documentation maintenance | current | [00-meta/maintenance.md](00-meta/maintenance.md) |
| META-template-adr | Template: ADR | current | [00-meta/templates/adr.md](00-meta/templates/adr.md) |
| META-template-postmortem | Template: Postmortem (blameless) | current | [00-meta/templates/postmortem.md](00-meta/templates/postmortem.md) |
| META-template-release-note | Template: Release note | current | [00-meta/templates/release-note.md](00-meta/templates/release-note.md) |
| META-template-runbook | Template: Runbook | current | [00-meta/templates/runbook.md](00-meta/templates/runbook.md) |
| META-template-spec | Template: Spec | current | [00-meta/templates/spec.md](00-meta/templates/spec.md) |
| PROD-folder-product | Product: case and plan | draft | [10-product/README.md](10-product/README.md) |
| PROD-case-analysis | Case Analysis (Review Iteration 1) | draft | [10-product/case-analysis.md](10-product/case-analysis.md) |
| PROD-case-brief | Case Brief | current | [10-product/case-brief.md](10-product/case-brief.md) |
| PROD-goals-scope | Goals and scope | draft | [10-product/goals-and-scope.md](10-product/goals-and-scope.md) |
| PROD-quarter-roadmap | Quarter roadmap | draft | [10-product/quarter-roadmap.md](10-product/quarter-roadmap.md) |
| PROD-stakeholders | Stakeholders | draft | [10-product/stakeholders.md](10-product/stakeholders.md) |
| DOM-folder-domain | Domain: content and leads | draft | [20-domain/README.md](20-domain/README.md) |
| DOM-business-rules | Business rules | draft | [20-domain/business-rules.md](20-domain/business-rules.md) |
| DOM-content-domain | Content domain | draft | [20-domain/content-domain.md](20-domain/content-domain.md) |
| DOM-lead-lifecycle | Lead lifecycle | draft | [20-domain/lead-lifecycle.md](20-domain/lead-lifecycle.md) |
| TEAM-folder-team-and-ai | Team and AI | draft | [30-team-and-ai/README.md](30-team-and-ai/README.md) |
| TEAM-agent-harness | Agent topology and AI engineering harness | draft | [30-team-and-ai/agent-topology-and-harness.md](30-team-and-ai/agent-topology-and-harness.md) |
| TEAM-ai-workflow | AI agent workflow | draft | [30-team-and-ai/ai-agent-workflow.md](30-team-and-ai/ai-agent-workflow.md) |
| TEAM-human-approval | Human approval policy | draft | [30-team-and-ai/human-approval-policy.md](30-team-and-ai/human-approval-policy.md) |
| TEAM-ownership | Team ownership model | draft | [30-team-and-ai/team-ownership.md](30-team-and-ai/team-ownership.md) |
| ARCH-folder-architecture | Architecture | draft | [40-architecture/README.md](40-architecture/README.md) |
| ARCH-availability | Availability and zero downtime | draft | [40-architecture/availability-and-zero-downtime.md](40-architecture/availability-and-zero-downtime.md) |
| ARCH-edge-routing | Edge routing and coexistence | draft | [40-architecture/edge-routing-and-coexistence.md](40-architecture/edge-routing-and-coexistence.md) |
| ARCH-external-verification | External Verification of Platform Facts (Directus, Next.js, Azure, Flyway, SEO) | current | [40-architecture/external-verification.md](40-architecture/external-verification.md) |
| ARCH-feature-flags | Feature flags | draft | [40-architecture/feature-flags.md](40-architecture/feature-flags.md) |
| ARCH-rendering | Rendering and caching | draft | [40-architecture/rendering-and-caching.md](40-architecture/rendering-and-caching.md) |
| ARCH-security | Security architecture | draft | [40-architecture/security.md](40-architecture/security.md) |
| ARCH-system-context | System context | draft | [40-architecture/system-context.md](40-architecture/system-context.md) |
| ARCH-target-architecture | Target architecture | draft | [40-architecture/target-architecture.md](40-architecture/target-architecture.md) |
| DATA-folder-data | Data | draft | [50-data/README.md](50-data/README.md) |
| DATA-content-migration | Content migration from WordPress | draft | [50-data/content-migration.md](50-data/content-migration.md) |
| DATA-content-model | Content model (Directus collections) | draft | [50-data/content-model.md](50-data/content-model.md) |
| DATA-erd | Entity relationship diagrams | draft | [50-data/erd.md](50-data/erd.md) |
| DATA-leads-database | Leads database | draft | [50-data/leads-database.md](50-data/leads-database.md) |
| DATA-schema-ownership | Schema ownership | draft | [50-data/schema-ownership.md](50-data/schema-ownership.md) |
| SPEC-folder-specs | Specs | draft | [60-specs/README.md](60-specs/README.md) |
| SPEC-lead-pipeline | Lead delivery pipeline: worker and mock CRM | draft | [60-specs/SPEC-lead-pipeline.md](60-specs/SPEC-lead-pipeline.md) |
| SPEC-web-slice | Web slice: Next.js app on Directus and the leads database | draft | [60-specs/SPEC-web-slice.md](60-specs/SPEC-web-slice.md) |
| SPEC-demo-runbook | Demo runbook: one command, seven steps | current | [60-specs/demo-runbook.md](60-specs/demo-runbook.md) |
| OPS-folder-operations | Operations | draft | [70-operations/README.md](70-operations/README.md) |
| OPS-ci-cd | CI/CD pipeline | draft | [70-operations/ci-cd-pipeline.md](70-operations/ci-cd-pipeline.md) |
| OPS-delivery-package | Delivery package | draft | [70-operations/delivery-package.md](70-operations/delivery-package.md) |
| OPS-edge-change-governance | Edge change governance | draft | [70-operations/edge-change-governance.md](70-operations/edge-change-governance.md) |
| OPS-environments | Environments | draft | [70-operations/environments.md](70-operations/environments.md) |
| OPS-observability | Observability without server access | draft | [70-operations/observability.md](70-operations/observability.md) |
| OPS-raci | Ownership and RACI | draft | [70-operations/ownership-raci.md](70-operations/ownership-raci.md) |
| OPS-release-process | Release process | draft | [70-operations/release-process.md](70-operations/release-process.md) |
| OPS-runbook-p0 | P0 incident runbook: edge change breaks the site | draft | [70-operations/runbooks/p0-incident-runbook.md](70-operations/runbooks/p0-incident-runbook.md) |
| OPS-postmortem-example | Post-mortem example: provider edge change P0 (illustrative scenario) | draft | [70-operations/runbooks/postmortem-p0-example.md](70-operations/runbooks/postmortem-p0-example.md) |
| QA-folder-quality | Quality | draft | [80-quality/README.md](80-quality/README.md) |
| QA-dod | Definition of done | draft | [80-quality/definition-of-done.md](80-quality/definition-of-done.md) |
| QA-budgets | Performance and SEO budgets | draft | [80-quality/performance-and-seo-budgets.md](80-quality/performance-and-seo-budgets.md) |
| QA-testing-strategy | Testing strategy | draft | [80-quality/testing-strategy.md](80-quality/testing-strategy.md) |
| ADR-0001-knowledge-architecture | ADR-0001: Knowledge architecture | current | [90-decisions/ADR-0001-knowledge-architecture.md](90-decisions/ADR-0001-knowledge-architecture.md) |
| ADR-0002-headless-cms-directus | Headless CMS: Directus on PostgreSQL | draft | [90-decisions/ADR-0002-headless-cms-directus.md](90-decisions/ADR-0002-headless-cms-directus.md) |
| ADR-0003-runtime-aks | Runtime: AKS with Gateway API ingress | draft | [90-decisions/ADR-0003-runtime-aks.md](90-decisions/ADR-0003-runtime-aks.md) |
| ADR-0004-edge-coexistence-strangler-fig | Edge coexistence: strangler fig at Front Door | draft | [90-decisions/ADR-0004-edge-coexistence-strangler-fig.md](90-decisions/ADR-0004-edge-coexistence-strangler-fig.md) |
| ADR-0005-schema-ownership | Schema ownership: Directus for content, Flyway for leads | draft | [90-decisions/ADR-0005-schema-ownership.md](90-decisions/ADR-0005-schema-ownership.md) |
| ADR-0006-lead-capture-outbox | Lead capture with a transactional outbox | draft | [90-decisions/ADR-0006-lead-capture-outbox.md](90-decisions/ADR-0006-lead-capture-outbox.md) |
| ADR-0007-rendering-strategy | Rendering strategy: static and ISR with tag revalidation | draft | [90-decisions/ADR-0007-rendering-strategy.md](90-decisions/ADR-0007-rendering-strategy.md) |
| ADR-0008-ci-github-actions-delivery-package | ADR-0008: GitHub Actions validation and a provider-agnostic delivery package | draft | [90-decisions/ADR-0008-ci-github-actions-delivery-package.md](90-decisions/ADR-0008-ci-github-actions-delivery-package.md) |
| ADR-0009-release-strategy-and-rollback | Release strategy and rollback | draft | [90-decisions/ADR-0009-release-strategy-and-rollback.md](90-decisions/ADR-0009-release-strategy-and-rollback.md) |
| ADR-0010-third-party-scripts-and-consent | ADR-0010: Third-party scripts and consent | draft | [90-decisions/ADR-0010-third-party-scripts-and-consent.md](90-decisions/ADR-0010-third-party-scripts-and-consent.md) |
| ADR-0011-ai-agents-human-approval | ADR-0011: AI agents with human approval and deterministic gates | draft | [90-decisions/ADR-0011-ai-agents-human-approval.md](90-decisions/ADR-0011-ai-agents-human-approval.md) |
| ADR-0012-availability-layers | Availability layers and zero-downtime strategy | draft | [90-decisions/ADR-0012-availability-layers.md](90-decisions/ADR-0012-availability-layers.md) |
| ADR-0013-ai-harness-hub-and-spoke | ADR-0013: AI harness with hub-and-spoke agents | draft | [90-decisions/ADR-0013-ai-harness-hub-and-spoke.md](90-decisions/ADR-0013-ai-harness-hub-and-spoke.md) |
| ADR-0014-feature-flags | ADR-0014: Feature flags, deploy is not release | draft | [90-decisions/ADR-0014-feature-flags.md](90-decisions/ADR-0014-feature-flags.md) |
| ADR-folder-decisions | Decisions (ADRs) | draft | [90-decisions/README.md](90-decisions/README.md) |
| META-index | Documentation index | current | [README.md](README.md) |
| STATE-backlog | BACKLOG | current | [state/BACKLOG.md](state/BACKLOG.md) |
| STATE-delivery-plan | Delivery plan | current | [state/DELIVERY-PLAN.md](state/DELIVERY-PLAN.md) |
| STATE-open-questions | Open Questions | current | [state/OPEN-QUESTIONS.md](state/OPEN-QUESTIONS.md) |
| STATE-folder-state | State: session memory | draft | [state/README.md](state/README.md) |
| STATE-start | START: bootstrap for a new chat | current | [state/START.md](state/START.md) |
| STATE-status | STATUS | current | [state/STATUS.md](state/STATUS.md) |

<!-- index:end -->
