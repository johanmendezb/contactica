---
name: docs-keeper
description: Use after any change to keep docs the source of truth: frontmatter, indexes, claim labels, links and docs:check.
---

# Docs keeper

## Procedure
1. `pnpm docs:check` first (baseline). Read AGENTS.md and docs/00-meta/frontmatter.md and conventions.md.
2. For each changed behavior, find the doc that states it (grep docs/ for the term) and fix the doc, or fix the code if the doc is right.
3. New document: copy the template in docs/00-meta/templates/, set the id prefix and type, `updated` date, `related` ids; link it from its folder README; run `pnpm docs:index`.
4. Label claims: Case fact, Verified (URL and date), Decision, Assumption. Never invent client facts.
5. Do not edit docs/state/* in a spoke; propose the lines to the hub, which updates them at session close.
6. English only, no em dashes (use commas, colons, parentheses or a hyphen).

## Gate
`pnpm docs:check` ends with 0 errors.

## Never
Leave code and docs disagreeing; write secrets; add a doc without frontmatter; rewrite an accepted ADR instead of superseding or amending it.
