---
description: Plan a task into slices with acceptance criteria, files, skills and gates (planner spoke)
argument-hint: <task or issue description>
allowed-tools: Read, Grep, Glob, Agent
---
Plan this task: $ARGUMENTS

1. Read AGENTS.md, docs/state/START.md, docs/state/STATUS.md and the docs/ADRs the task touches (smallest context).
2. If the change is small (one file or one area, no schema or edge change), say so and stop: the hub does it directly.
3. Otherwise launch the `planner` subagent (model pinned in its file) with the task, the branch, what must not be touched, and the files to read.
4. Present the plan: slices, acceptance criteria, skill and gate per slice, human approvals needed (docs/30-team-and-ai/human-approval-policy.md).
5. Do not implement. Wait for the engineer to accept the plan.

End with one line: `VEREDICTO: plan-ready | needs-input`.
