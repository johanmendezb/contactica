---
name: directus-schema-change
description: Use when adding or changing a Directus collection, field, relation, role or permission (content model). Not for lead tables, which are Flyway.
---

# Directus schema change

Ownership: Directus owns content tables, Flyway owns lead tables (docs/50-data/schema-ownership.md, ADR-0005).

## Procedure
1. Read docs/50-data/content-model.md and docs/50-data/schema-ownership.md. Confirm the change is content, not leads.
2. Edit the schema definition under apps/cms/schema/ (and the build script apps/cms/scripts/build-model.mjs if it generates it).
3. Start the local stack: `pnpm stack:up`. Apply: `pnpm cms:apply` (schema plus idempotent bootstrap).
4. Re-run `pnpm cms:apply` a second time; it must change nothing (idempotent).
5. Refresh the snapshot: `pnpm cms:snapshot`; review `git diff apps/cms/schema` (the drift check CI runs).
6. Update typed queries in apps/web that consume the collection, then docs/50-data/content-model.md and docs/50-data/erd.md.
7. Seed if needed: `pnpm cms:seed`.

## Gate
`pnpm cms:apply` twice with no diff, `pnpm cms:snapshot` clean, `pnpm typecheck`, `pnpm test`, `pnpm docs:check`.

## Human gate
Schema change: Lead approves the PR (human-approval-policy).

## Never
Edit the live CMS by hand and skip the snapshot; touch lead tables here; run against any non-local Directus; put admin credentials in files.
