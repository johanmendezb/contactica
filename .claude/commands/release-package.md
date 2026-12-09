---
description: Prepare the delivery package and release note for human approval (never applies anything)
argument-hint: <version or commit sha>
allowed-tools: Read, Grep, Glob, Edit, Write, Bash, Agent
---
Prepare the release package for: $ARGUMENTS

1. Load the `release-package` skill and read docs/70-operations/release-process.md and docs/70-operations/delivery-package.md.
2. Confirm gates are green on that commit (run `/verify full`). Stop if red.
3. Run `pnpm delivery:package`; draft the release note from docs/00-meta/templates/release-note.md with risk class, rollback plan and evidence list.
4. Stop at the hand-off. The Lead proposes, the client release board and the provider approve and apply. Agents never deploy, never hold production credentials.

End with one line: `VEREDICTO: package-ready-for-approval | blocked`.
