---
id: META-maintenance
type: meta
title: "Documentation maintenance"
status: current
confidence: proposed
sources: []
verified_at: n/a
updated: 2026-12-07
related: [META-conventions, STATE-status, STATE-start]
---

# Documentation maintenance

## When to update what

| Event | Update |
| --- | --- |
| Every feature | its spec in `60-specs/`, the test notes in `80-quality/`, BACKLOG |
| Every schema change | `50-data/` docs and the schema ownership ADR if ownership moves |
| Every release | release note, delivery package doc, STATUS (what is live, verified how) |
| Every incident | runbook used, postmortem, START lessons if a trap was found |
| Every agent rule change | `AGENTS.md`, `30-team-and-ai/`, and the ADR on agents |
| End of every session | the session-close checklist below |

## Session-close checklist

1. Findings made late go back into the decision or doc they amend (an ADR gets an addendum).
2. STATUS: what is done, **how it was verified**, what is in progress, what is next in priority order.
3. START: add lessons that cost time and do not depend on state.
4. BACKLOG: planned but not built items, with their decided shape.
5. Memory: operational notes useful between sessions (kept outside the repo if private).
6. Run `pnpm docs:check` and `pnpm docs:index`; commit only when the task asks for it.
7. Warn about context before it runs out, and write the closing notes before starting one more task.
