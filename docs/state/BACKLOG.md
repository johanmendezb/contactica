---
id: STATE-backlog
type: state
title: "BACKLOG"
status: current
confidence: proposed
sources: []
verified_at: n/a
updated: 2026-12-08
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
| B-10 | apps/web: Next.js page builder render, product page, article, lead form | planned |
| B-11 | apps/cms: Directus with schema snapshot | planned |
| B-12 | db/leads: Flyway migrations | planned |
| B-13 | Lead worker with outbox and mock CRM | planned |
| B-14 | docker-compose local stack | planned |

## CI/CD

| Id | Item | Status |
| --- | --- | --- |
| B-15 | PR gates (lint, types, tests, docs:check, budgets) | planned |
| B-16 | Build images once, record digests | planned |
| B-17 | Delivery package assembly and publish | planned |

## Infra

| Id | Item | Status |
| --- | --- | --- |
| B-18 | Kubernetes manifests via Helm or Kustomize | planned |
| B-19 | Bicep module skeleton: Front Door/WAF, AKS, PostgreSQL, Key Vault, Monitor | planned |

## Presentation

| Id | Item | Status |
| --- | --- | --- |
| B-20 | Deck in Spanish | planned |
| B-21 | Deck in English | planned |
| B-22 | Speaker notes | planned |
| B-23 | Demo script | planned |
