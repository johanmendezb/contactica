---
description: Adversarial review of the current diff against repo rules, ADRs and the definition of done (reviewer spoke)
argument-hint: [base branch or PR number, default main]
allowed-tools: Read, Grep, Glob, Bash(git diff:*), Bash(git log:*), Bash(git status:*), Agent
---
Review the diff against ${ARGUMENTS:-main}.

1. Collect `git diff --stat` and the changed file list.
2. Launch the `reviewer` subagent with the diff scope, AGENTS.md, docs/80-quality/definition-of-done.md and the relevant ADRs.
3. Merge its findings into a list: blocker, major, minor, each with file and fix.
4. State which approvals a human must give (schema change, edge, release) per docs/30-team-and-ai/human-approval-policy.md. The review is advisory and never replaces gates or a human.

End with one line: `VEREDICTO: approve | changes-requested | blocked`.
