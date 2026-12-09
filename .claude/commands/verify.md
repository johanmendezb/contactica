---
description: Run the deterministic gates locally in the same order as CI and report results (verifier spoke)
argument-hint: [fast|full] (default fast)
allowed-tools: Read, Grep, Glob, Bash, Agent
---
Verify the working tree, mode: ${ARGUMENTS:-fast}.

fast: `pnpm docs:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm redirects:check`.
full: fast plus schema drift (`pnpm cms:snapshot` then `git diff --stat apps/cms/schema`), `pnpm db:migrate` on the local compose stack, `pnpm e2e`.

Launch the `verifier` subagent (or run the commands in the hub for a tiny change). Report gate, exit code and first failing cause. The same gates run in CI (docs/70-operations/ci-cd-pipeline.md), so green here must mean green there. Do not fix anything in this command; route failures back to /build.

End with one line: `VEREDICTO: green | red`.
