---
id: DATA-schema-ownership
type: data
title: "Schema ownership"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [ADR-0005-schema-ownership, DATA-content-model, DATA-leads-database, DOM-content-domain]
---

# Schema ownership

Rule: every database object has exactly one owning tool. Two databases, two owners. Rationale and rejected options are in [ADR-0005](../90-decisions/ADR-0005-schema-ownership.md).

| | Content database | Leads database |
| --- | --- | --- |
| Holds | Directus system tables and our collections | Submissions, outbox, delivery attempts, consent records (PII) |
| Owner tool | Directus | Flyway |
| Source of truth in git | `apps/cms/schema/snapshot.yaml` (data model) plus `apps/cms/scripts/bootstrap.mjs` (roles, policies, permissions, flows) | `db/leads/migrations/V<n>__<name>.sql` |
| Applied by | `schema apply` and the bootstrap script, run as part of the delivery package | Flyway `migrate`, run as a Kubernetes Job in the delivery package |
| DB roles | Directus runtime role | `app_writer`, `lead_worker`, `analyst_ro`, migration role (see [leads database](leads-database.md)) |

Two databases rather than two schemas in one: schema isolation through the search path is not officially documented for Directus (**Verified**: external verification Q4, not verified from official docs).

## Content database: snapshot plus bootstrap

- **Data model**: `npx directus schema snapshot` produces YAML; `schema diff` and `schema apply --dry-run` run in CI against a throwaway instance; the diff rejects different Directus versions, so the image is pinned to an exact 12.x tag (**Verified**: external verification Q3).
- **Roles, policies, permissions, flows**: the snapshot does not include them (**Verified**: Q3, the tutorial does not say so). A versioned bootstrap script in git applies them through the Directus API, idempotently (look up by stable key, create or update).
- **Environment Sync** (Directus 12.2.0 or later, `d6s sync`) covers both and keeps JSON in git, but needs identical versions and an admin token, and its stable status is not stated (**Verified**: Q3). **Decision**: evaluate it together with the license decision; until then use snapshot plus bootstrap.
- **Content records are not promoted.** Editors create content in production; the migration pipeline loads migrated content per environment ([content migration](content-migration.md)).
- Agents never hold production credentials; production is applied by the provider with approval (see AGENTS.md).

## Leads database: Flyway forward-only

- Versioned SQL, one migration per change, reviewed like code. Undo is a paid Flyway feature (**Verified**: external verification Q22), so we are forward-only: rollback means running the previous application version against the expanded schema, then fixing forward.
- Flyway runs as a pre-release Job with the migration role; the app roles cannot alter schema.

## Promotion: dev, staging, production

```mermaid
flowchart LR
    A[PR merged] --> B[CI: snapshot diff + Flyway validate on throwaway DBs]
    B --> C[Delivery package: image digests, snapshot, bootstrap, SQL, evidence]
    C --> D[Dev: automatic apply]
    D --> E[Staging: apply, smoke, contract tests]
    E --> F[Approval by humans]
    F --> G[Provider applies to production]
```

The same package, byte for byte, goes through all three environments. Schema changes ship in the package ahead of the application version that needs them (expand first).

## Expand and contract worked examples

Blue and green deployments share the same databases, so every schema change must be compatible with the previous app version (N-1).

### Example 1: rename a product field (Directus), `eligibility` to `eligibility_criteria`

| Step | Release | Change | N-1 safe |
| --- | --- | --- | --- |
| Expand | R1 | Add `eligibility_criteria` via snapshot; app reads new field, falls back to old. | Yes: old app ignores the new field. |
| Migrate | R1 | One-off script copies values (idempotent, re-runnable). | Yes. |
| Switch | R2 | App reads and the editor UI shows only the new field; old field hidden. | Yes: old field still populated. |
| Contract | R3 (after the observation window) | Remove the old field via snapshot. | Yes: no running version reads it. |

Directus has no rename that keeps data; a direct rename in the snapshot would drop the old column's data for the previous app version, hence the three releases.

### Example 2: add a column to `lead_submission`, `preferred_contact_time`

| Step | Release | Change | N-1 safe |
| --- | --- | --- | --- |
| Expand | R1 | `V7__add_preferred_contact_time.sql`: `ALTER TABLE lead_submission ADD COLUMN preferred_contact_time text NULL;` | Yes: nullable, no default rewrite, old app does not write it. |
| Use | R2 | App and worker write and read it. | Yes. |
| Tighten (optional) | R3 | Backfill, then add a `CHECK` as `NOT VALID` and validate later. | Yes if all running versions write it. |

Never in one step: adding a `NOT NULL` column without a default, renaming or dropping a column still read by N-1.

## What never happens

- Flyway touches Directus tables (or Directus touches leads tables).
- Manual schema edits in any environment, production above all. A hotfix to schema is a migration in git, applied through the package.
- Two tools managing the same object.
- Applying a snapshot with `mirror` mode to production without a reviewed diff, since mirror marks target-only items for deletion (**Verified**: external verification Q3).
- A migration that cannot run with the previous app version still serving traffic.
