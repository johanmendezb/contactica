---
name: adr-writer
description: Use when a decision with lasting consequences is made or changed (technology, ownership, process, security) and must be recorded as an ADR.
---

# ADR writer

## Procedure
1. List docs/90-decisions/ and take the next number. Copy docs/00-meta/templates/adr.md to `ADR-NNNN-<slug>.md`.
2. Frontmatter: id `ADR-NNNN-<slug>`, type decision, status draft, confidence proposed, sources, related ids.
3. Sections: Context (forces, Case facts), Decision (what and why), Alternatives considered (why not), Consequences (positive, negative, follow-ups). Label claims Case fact, Verified, Decision or Assumption.
4. Add the row to the ADR table in docs/90-decisions/README.md; link from the docs the decision affects.
5. Changing an old decision: write a new ADR that supersedes it and set the old status to superseded; do not rewrite history.
6. Run `pnpm docs:index` and `pnpm docs:check`.

## Gate
`pnpm docs:check` 0 errors. Status moves from proposed to current only by human approval (Lead).

## Never
Record a decision as current without approval; present an assumption as a fact; mention who suggested a technology as the reason.
