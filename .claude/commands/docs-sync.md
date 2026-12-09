---
description: Bring docs in line with the current change and run docs:check (docs-keeper spoke)
argument-hint: [diff base, default main]
allowed-tools: Read, Grep, Glob, Edit, Write, Bash, Agent
---
Sync docs with the diff against ${ARGUMENTS:-main}.

1. Load the `docs-keeper` skill. Run `pnpm docs:check` first.
2. Launch the `docs-keeper` subagent with the diff and the list of docs likely affected (specs, data model, ADR table, README indexes).
3. If a decision changed, load `adr-writer`. Run `pnpm docs:index` if documents were added.
4. docs/state/* is updated by the hub at session close, not by the spoke.
5. Run `pnpm docs:check`; 0 errors required.

End with one line: `VEREDICTO: docs-in-sync | problems`.
