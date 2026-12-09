---
name: release-package
description: Use when preparing a versioned delivery package and release note for the provider. Prepares for approval only; never deploys.
---

# Release package

## Procedure
1. Read docs/70-operations/release-process.md, docs/70-operations/delivery-package.md and docs/80-quality/definition-of-done.md (release section).
2. Confirm main is green: gates from docs/70-operations/ci-cd-pipeline.md (`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm redirects:check`, `pnpm docs:check`, e2e).
3. Ask which release class applies (standard by default, low-risk-patch, hotfix with an incident id, high-uncertainty-feature, schema-change, edge-change, cms-worker; table in docs/70-operations/release-process.md) and why. Run `node scripts/check-release-class.mjs --base origin/main --class <class>` and stop if it fails.
4. Build the package: `pnpm delivery:package -- ... --release-class <class>` (immutable image digests, manifests, migrations, evidence, runbooks; ROLLBACK.md is rendered per class).
5. Draft the release note from docs/00-meta/templates/release-note.md: scope, release class, risk class, migrations included, rollback plan, evidence list, observation window.
6. List the approvals needed and stop. Lead proposes; the client release board and the provider approve and apply.

## Gate
Manifest matches digests, evidence folder complete, rollback steps present, `release_class` set and checked, `pnpm docs:check`.

## Human gate
Formal release approval by the client flow and the provider.

## Never
Hold or request production credentials; run kubectl, az or helm against production; mark a package known-good before external verification; skip the staging rehearsal.
