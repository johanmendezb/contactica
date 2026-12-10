---
id: STATE-backlog
type: state
title: "BACKLOG"
status: current
confidence: proposed
sources: []
verified_at: n/a
updated: 2026-12-09
related: [STATE-status, STATE-delivery-plan]
---

# BACKLOG

Documentation items B-01 to B-09 are `done` (2026-12-08). Everything else is `planned`.

## Documentation

| Id | Item | Status |
| --- | --- | --- |
| B-01 | Product docs: case brief, analysis, goals and scope, stakeholders | done |
| B-02 | Domain docs: content domain, lead lifecycle, business rules | done |
| B-03 | Architecture docs: context, target, edge routing, security | done |
| B-04 | Data docs: Directus collections, ERD, schema ownership, lead database | done |
| B-05 | Operations docs: environments, release, delivery package, observability, runbooks | done |
| B-06 | Quality docs: testing, CI gates, budgets, SEO checks, Definition of Done | done |
| B-07 | Team and AI docs: ownership model, agent workflow, approval policy | done |
| B-08 | ADRs 0002 to 0012 | done |
| B-09 | Proposed quarter roadmap | done |

## Code slice

| Id | Item | Status |
| --- | --- | --- |
| B-10 | apps/web: Next.js page builder render, product page, article, lead form | done |
| B-11 | apps/cms: Directus with schema snapshot | done |
| B-12 | db/leads: Flyway migrations | done |
| B-13 | Lead worker with outbox and mock CRM | done |
| B-14 | docker-compose local stack | done |

## CI/CD

| Id | Item | Status |
| --- | --- | --- |
| B-15 | PR gates (lint, types, tests, docs:check, budgets) | done |
| B-16 | Build images once, record digests | done |
| B-17 | Delivery package assembly and publish | done |

## Infra

| Id | Item | Status |
| --- | --- | --- |
| B-18 | Kubernetes manifests via Helm or Kustomize | done |
| B-19 | Bicep module skeleton: Front Door/WAF, AKS, PostgreSQL, Key Vault, Monitor | done |

## Presentation

| Id | Item | Status |
| --- | --- | --- |
| B-20 | Deck in Spanish | done |
| B-21 | Deck in English | done |
| B-22 | Speaker notes | done |
| B-23 | Demo script | done |

## GitHub readiness

| Id | Item | Status |
| --- | --- | --- |
| B-24 | CI and release workflows run on GitHub-hosted runners without cloud secrets | done |
| B-25 | Verify CI green on GitHub after the owner push | planned |
| B-26 | Calibrate Lighthouse budgets on GitHub runners, then make the step blocking | planned |
| B-27 | Add axe accessibility checks to Playwright (`a11y` step was removed because no suite existed) | planned |
| B-28 | Triage high advisories (zod in apps/web, vitest and vite dev tooling) and make the full audit blocking | planned |
| B-29 | Set `REGISTRY_PREFIX` (GHCR or ACR with OIDC) to publish and sign images | planned |
| B-30 | Pin Directus and Flyway versions in CI via compose (done) and keep them in step with the provider | done |
