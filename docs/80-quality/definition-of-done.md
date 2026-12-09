---
id: QA-dod
type: quality
title: "Definition of done"
status: draft
confidence: proposed
sources: [AGENTS.md, docs/10-product/case-analysis.md]
verified_at: n/a
updated: 2026-12-09
related: [ARCH-feature-flags, QA-testing-strategy, QA-budgets, OPS-ci-cd, OPS-release-process]
---

# Definition of done

Decision: a work item is done only when every applicable line holds. "Applicable" is stated in the PR description; skipping a line needs a reason written there. The Junior uses this list as a self-review before asking for review.

## For every change

- [ ] Acceptance criteria met and demonstrated (screenshot, test or log)
- [ ] All blocking CI gates green on the PR (see [pipeline](../70-operations/ci-cd-pipeline.md))
- [ ] Unit and integration tests added or updated for new behavior; critical journey added if a revenue or SEO path changed
- [ ] Reviewed and approved by a human owner (CODEOWNERS); AI review comments addressed or dismissed with a reason
- [ ] No secrets, no PII in code, logs, fixtures or prompts
- [ ] Docs updated in the same change if behavior or a decision changed; `pnpm docs:check` ends with zero errors
- [ ] Accessibility checked (axe clean; keyboard and focus manually for new interactive parts)
- [ ] Performance budget respected (see [budgets](performance-and-seo-budgets.md))

## Additionally, by type of change

| Change | Extra conditions |
| --- | --- |
| Directus schema | Snapshot updated, drift check clean, bootstrap script idempotent, consumer typed queries updated |
| Flyway migration | Forward-only, expand or contract (never both), N-1 application compatible, fix-forward path written, applied on an empty and on a previous-release database |
| Lead pipeline | Idempotency and failure-mode tests pass; no PII added to logs; dead-letter handling reviewed |
| New or changed page type or route | Metadata, canonical, sitemap entry, JSON-LD, redirect map entry if a URL changed; SEO checks green |
| Third-party script | Owner, purpose, consent category and measured cost recorded; budget gate green (see [ADR-0010](../90-decisions/ADR-0010-third-party-scripts-and-consent.md)) |
| Edge or infrastructure configuration | Treated as an Edge release: contract suite updated, change request prepared (see [edge governance](../70-operations/edge-change-governance.md)) |
| New or risky feature | Behind a flag registered in `flags/flags.yaml` with `off_behavior` and `needs_special_handling` written; both states tested (ON and OFF); `node scripts/check-flags.mjs` green; removal planned (expiry within 60 days and a removal ticket); cache tags listed if the flag changes ISR output (see [feature flags](../40-architecture/feature-flags.md)) |
| Dependency update | Audit clean for high and critical; changelog read for breaking changes |

## For a release (package level)

- [ ] Package built from main, signed, SBOM generated
- [ ] Staging rehearsal passed, including rollback
- [ ] Release note written with risk class, approvals and rollback plan
- [ ] Evidence folder complete (see [delivery package](../70-operations/delivery-package.md))
- [ ] Observation window completed and the package marked known-good after production verification

## Not done means

Not merged, not released. A partially done item is split into a done part and a new ticket, never carried silently.
