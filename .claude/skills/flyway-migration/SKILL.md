---
name: flyway-migration
description: Use when changing the lead database (tables, indexes, grants, views) via a new Flyway migration under db/leads/migrations.
---

# Flyway migration (lead database)

Rules: forward-only, expand then contract (never both in one release), compatible with the previous app version (N-1), fix-forward path written (docs/80-quality/definition-of-done.md).

## Procedure
1. Read docs/50-data/leads-database.md, docs/50-data/schema-ownership.md and ADR-0005.
2. List `db/leads/migrations/`; the next file is `V<n+1>__<snake_case>.sql`. Never edit an existing V file: .claude/hooks/guard-write.sh blocks it.
3. Write the SQL. Expand step: add nullable columns or new tables with defaults. Contract step ships in a later release after the app stops using the old shape. Include grants consistent with V2.
4. Apply on an empty database and on a database at the previous release: `pnpm stack:up` then `pnpm db:migrate` (flyway through docker compose); run `flyway validate` the same way CI does.
5. Update docs/50-data/leads-database.md and the ERD; write the fix-forward note in the PR.
6. If the lead worker or web code reads the table, update packages/lead-contract and the worker tests.

## Gate
`pnpm db:migrate` on both databases, `pnpm test`, `pnpm typecheck`, `pnpm docs:check`.

## Human gate
Schema change: Lead approves. Production migration is part of the release package, applied by the provider.

## Never
Edit or rename an applied migration; use `DROP` of data in the same release as the expand; run against non-local databases; store PII in fixtures.
