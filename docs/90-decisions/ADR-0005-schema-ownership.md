---
id: ADR-0005-schema-ownership
type: decision
title: "Schema ownership: Directus for content, Flyway for leads"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [DATA-schema-ownership, DATA-content-model, DATA-leads-database, ADR-0006-lead-capture-outbox]
---

# ADR-0005: Two databases, two schema owners

Status: proposed.

## Context
- Directus manages its own tables and the collections we define. Flyway is our standard for application-owned schema (locked decision).
- Directus schema snapshots cover the data model only; roles, policies and flows are not in them (**Verified**: external verification Q3). Environment Sync covers more but needs Directus 12.2.0 or later and identical versions (Q3).
- Isolating schemas in one database through the search path is not officially documented for Directus (Q4).
- Flyway undo is a paid feature (Q22).
- Leads hold PII and need different DB roles and blast radius.
- Production is applied by an external provider, so schema changes must be reviewable, versioned and N-1 compatible (blue and green share databases).

## Decision
1. Two separate PostgreSQL databases: content (Directus owns) and leads (Flyway owns).
2. Content: `schema snapshot` YAML in git for the data model, plus a versioned, idempotent bootstrap script through the Directus API for roles, policies, permissions and flows. Environment Sync is evaluated together with the license decision and may replace the script.
3. Leads: Flyway forward-only versioned SQL, run as a Job in the delivery package.
4. Both promote dev, staging, production as part of one delivery package, using expand and contract.
5. Forbidden: Flyway on Directus tables, manual production schema edits, two tools on one object.

## Alternatives considered
| Option | Why rejected |
| --- | --- |
| Flyway over Directus tables | Directus changes its own system tables on upgrade; two tools on one object causes drift. |
| One database, two schemas | Search-path isolation is not officially documented for Directus; weaker PII isolation. |
| Leads inside Directus collections | Mixes PII with editor-accessible content, spends collection cap (25), and Directus is not built for a worker polling an outbox with row locks. |
| Environment Sync only, now | Stable status unconfirmed and depends on the license tier; kept as an evaluated upgrade. |
| Flyway with paid undo | Cost and false confidence; fix-forward plus N-1 compatibility is the same safety with no license. |

## Consequences
- Positive: no drift, PII isolated, every schema change is a reviewed file in git.
- Negative: two promotion paths to run and test; the bootstrap script is our code to maintain until Environment Sync replaces it; renames cost three releases (see worked examples).
- Follow-ups: confirm the license tier and Environment Sync stability; pin the Directus image to an exact 12.x tag; add snapshot diff and Flyway validate to CI.
