---
id: ADR-0001-knowledge-architecture
type: decision
title: "ADR-0001: Knowledge architecture"
status: current
confidence: proposed
sources: [AGENTS.md]
verified_at: n/a
updated: 2026-12-07
related: [META-conventions, META-frontmatter, STATE-start]
---

# ADR-0001: Knowledge architecture

## Context

The team is three people (a lead, one Mid, one Junior) plus AI agents. A provider controls
production, so our knowledge about the system is partial and must be explicit. Knowledge that lives in
chats or in one person's head is lost on handover, and agents start every session cold.

## Decision

- All project knowledge lives in a `docs/` tree with numbered folders by responsibility.
- Every document carries frontmatter (id, type, status, confidence, sources, dates, related).
- `scripts/docs-check.mjs` (`pnpm docs:check`) validates the frontmatter and conventions, and
  generates the index in `docs/README.md`.
- A state layer in `docs/state/` (START, STATUS, BACKLOG, DELIVERY-PLAN) is the session memory.
- `AGENTS.md` is the entry point for every agent and points to START and the docs index.

## Alternatives considered

- **Wiki outside the repo:** drifts from the code and cannot be checked in CI.
- **Notion or Confluence:** good for collaboration, but agents lack reliable access and there is no review trail.
- **No structure:** cheapest now, most expensive at the first handover.

## Consequences

- Docs are reviewed like code, in pull requests.
- Small overhead per change: keep frontmatter and state current.
- Agents can start from files alone; no chat history is required.
