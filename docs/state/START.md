---
id: STATE-start
type: state
title: "START: bootstrap for a new chat"
status: current
confidence: proposed
sources: [AGENTS.md]
verified_at: n/a
updated: 2026-12-08
related: [STATE-status, META-index, META-maintenance]
---

# START: bootstrap for a new chat or agent

## What this project is

1. "Contactica Web Platform Modernization": a proposal for a financial-services client (never named).
2. The client runs a main portal and microsites on monolithic WordPress on Azure, hosted by an external provider.
3. Three pillars: A) migration architecture, CMS data model and SEO; B) CI/CD and quality with a provider-controlled production; C) P0 response, team distribution and AI agents.
4. Stack (locked): Next.js, Directus on PostgreSQL, Flyway, AKS, Azure Front Door + WAF, GitHub Actions, pnpm monorepo.
5. Nothing is in production. This is a proposal presented on Friday 2026-12-11.

## Reading order

1. This file.
2. [STATUS](STATUS.md)
3. [Docs index](../README.md)
4. The document for your task.

## Standing rules

- English everywhere. No em dashes.
- Stay inside the three pillars.
- No secrets in files; agents get no production credentials.
- Never use `git stash`.
- Tiered models: orchestrator plans and reviews; subagents run on pinned cheaper models.
- Run `pnpm docs:check` before and after each task.

## Lessons that cost time

- Directus Core caps collections at 25; the content model uses 24, so the cap shapes every model change (add a collection only by removing or merging another). See [content model](../50-data/content-model.md).
- Next.js on several pods keeps a cache per pod by default: it needs a shared Redis cache handler, a shared Server Actions encryption key and a deploymentId. See [rendering and caching](../40-architecture/rendering-and-caching.md).
- Azure Front Door has no built-in configuration rollback: rollback is redeploying the previous IaC version, and WAF propagation takes up to about 20 minutes. See [edge change governance](../70-operations/edge-change-governance.md).
- Keep Directus and Flyway in separate databases (content and leads): Directus owns its schema snapshot, Flyway owns the lead tables. See [ADR-0005](../90-decisions/ADR-0005-schema-ownership.md).
- Mermaid sequence diagrams treat a semicolon as a statement separator: never use it inside message text.
