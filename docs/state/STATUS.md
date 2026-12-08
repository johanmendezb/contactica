---
id: STATE-status
type: state
title: "STATUS"
status: current
confidence: proposed
sources: []
verified_at: n/a
updated: 2026-12-08
related: [STATE-start, STATE-backlog, STATE-delivery-plan]
---

# STATUS

**Phase: architecture and planning docs complete (2026-12-08)**

Nothing is in production: this is a proposal. No application code exists yet.

## Done

- Repository skeleton, `AGENTS.md`, docs tree with frontmatter, glossary, templates, ADR-0001, state layer.
  Verified by `node scripts/docs-check.mjs` (73 docs, 0 errors, 0 warnings) and a grep for em dashes in docs.
- Case analysis, reconciled with external verification of 25 vendor facts (9 high confidence, rest medium or low with reasons).
  Verified by: no verify markers left, docs:check green, ADR links added next to positions P1 to P16.
- Product, domain, team and AI, architecture, data, operations (including P0 runbook and example postmortem) and quality docs.
  Verified by docs:check (frontmatter, links, ids) and a cross-document grep for the canonical facts: three workloads, Gateway API via Application Gateway for Containers, `/server/ping` and `/api/health`, lead states and table names, 15 minute rollback and 20 minute WAF propagation, Directus MSCL and the 25 collection cap, Next.js 16.5 with `proxy`, release defaults, Service Bus deferred.
- ADRs 0001 to 0012 (0001 current, 0002 to 0012 proposed), indexed in the decisions README with links. ADR numbers cross-checked by grep.
- Mermaid validation: 21 blocks extracted and rendered with `@mermaid-js/mermaid-cli@11`; 20 valid at first pass, 1 sequence diagram fixed (semicolons in messages), all 21 valid after the fix.
- Folder README indexes refreshed and `docs:check --write-index` run.

## In progress

- Nothing. Approval of the proposed ADRs is pending the review with the client team.

## Next, in priority order

1. Hello-world code slice (apps/web page builder render and lead form, apps/cms snapshot, db/leads Flyway, lead-worker with mock CRM, docker-compose).
2. CI workflows and the delivery package generator.
3. Infra manifests (Kubernetes with Gateway API, Bicep skeleton).
4. Deck in Spanish and English, speaker notes, demo script.
5. Rehearsal.
