---
name: release-package
description: Use when preparing a versioned delivery package and release note for the provider. Prepares for approval only; never deploys.
---

# Release package

## Procedure
1. Read docs/70-operations/release-process.md, docs/70-operations/delivery-package.md and docs/80-quality/definition-of-done.md (release section).
2. Confirm main is green: gates from docs/70-operations/ci-cd-pipeline.md (`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm redirects:check`, `pnpm docs:check`, e2e).
3. Build the package: `pnpm delivery:package` (immutable image digests, manifests, migrations, evidence, runbooks).
4. Draft the release note from docs/00-meta/templates/release-note.md: scope, risk class, migrations included, rollback plan, evidence list, observation window.
5. List the approvals needed and stop. Lead proposes; the client release board and the provider approve and apply.

## Gate
Manifest matches digests, evidence folder complete, rollback steps present, `pnpm docs:check`.

## Human gate
Formal release approval by the client flow and the provider.

## Never
Hold or request production credentials; run kubectl, az or helm against production; mark a package known-good before external verification; skip the staging rehearsal.
