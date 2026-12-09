---
description: Implement one planned slice with a builder spoke, loading the matching skill and running fast gates
argument-hint: <slice id or description> [area: web|cms-schema|leads-db|infra]
allowed-tools: Read, Grep, Glob, Edit, Write, Bash, Agent
---
Build: $ARGUMENTS

1. Confirm the slice, its acceptance criteria and the area exist (from /plan or /spec). If not, stop and ask.
2. Pick the skill by area: web -> `nextjs-block` (and `seo-guard`, `a11y-check` for pages); cms-schema -> `directus-schema-change`; leads-db -> `flyway-migration` or `lead-pipeline`; infra -> follow docs/70-operations/edge-change-governance.md (draft only, never apply).
3. Small change: do it in the hub. Larger: launch the `builder` subagent with context, files, the skill, the criteria and the fast gates to run.
4. Run `pnpm lint`, `pnpm typecheck` and the area tests. Do not commit; the hub commits only after human review.
5. Never touch production, never stash, no secrets, no em dashes.

End with one line: `VEREDICTO: built | problems`.
