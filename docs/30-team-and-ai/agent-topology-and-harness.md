---
id: TEAM-agent-harness
type: team
title: "Agent topology and AI engineering harness"
status: draft
confidence: proposed
sources: [AGENTS.md, .claude/settings.json, .claude/hooks/guard-bash.sh, .claude/hooks/guard-write.sh, docs/30-team-and-ai/ai-agent-workflow.md, docs/30-team-and-ai/human-approval-policy.md]
verified_at: n/a
updated: 2026-12-09
related: [TEAM-ai-workflow, TEAM-human-approval, TEAM-ownership, ADR-0011-ai-agents-human-approval, ADR-0013-ai-harness-hub-and-spoke, QA-dod, OPS-ci-cd]
---

# Agent topology and AI engineering harness

**Decision (proposed).** AI work in this repository runs as a hub and spoke topology inside a deterministic harness. The harness, not the prompt, is what makes quality repeatable. This document extends [AI agent workflow](ai-agent-workflow.md) and does not change [Human approval policy](human-approval-policy.md); recorded in [ADR-0013](../90-decisions/ADR-0013-ai-harness-hub-and-spoke.md).

## 1. Hub and spoke

The **hub** is the orchestrator session run by an engineer. It owns the plan, splits the work, reviews spoke output, integrates, and is the only actor that commits, and only after human review. **Spokes** are specialized subagents with a pinned, cheaper model and narrow tools.

| Spoke | Role | Model tier | Tools | Scaffolded in |
| --- | --- | --- | --- | --- |
| planner | Slices, acceptance criteria, risks | Higher (opus) | Read only | `.claude/agents/planner.md` |
| spec-writer | Turns a slice into a spec | Higher | Read, write docs | planner in spec mode (`/spec`) |
| builder (web, cms-schema, leads-db, infra) | Implements one slice in one area | Lower (sonnet) | Read, edit, bash | `.claude/agents/builder.md` plus the area skill |
| reviewer | Adversarial review of a diff | Higher | Read, read-only bash | `.claude/agents/reviewer.md` |
| verifier | Runs gates and adversarial checks | Lower | Read, bash | `.claude/agents/verifier.md` |
| docs-keeper | Keeps docs and indexes in sync | Lower | Read, edit | `.claude/agents/docs-keeper.md` |
| content-migration, seo-audit, a11y-audit, incident-analyst, comms-drafter | On-demand, described in [AI agent workflow](ai-agent-workflow.md) | Lower | Per task | Skills (`seo-guard`, `a11y-check`, `incident-comms`, `feature-flag`); no dedicated agent file yet |

Spokes never talk to each other. All coordination goes through the hub. Why: one source of truth for the plan, every decision is auditable in one transcript, and there is no context drift from agents paraphrasing each other.

```mermaid
flowchart TD
    H1{{Human: accepts plan}} --> HUB
    HUB[Hub: orchestrator session run by an engineer]
    HUB --> P[planner]
    HUB --> B[builder: web / cms-schema / leads-db / infra]
    HUB --> R[reviewer]
    HUB --> V[verifier]
    HUB --> D[docs-keeper]
    HUB -.-> O[on-demand: content-migration, seo-audit, a11y-audit, incident-analyst, comms-drafter]
    P --> HUB
    B --> HUB
    R --> HUB
    V --> HUB
    D --> HUB
    O -.-> HUB
    HUB --> G{Deterministic gates}
    G -- fail --> HUB
    G -- pass --> H2{{Human: PR review and approval}}
    H2 --> M[Merge, delivery package]
    M --> H3{{Human: Lead proposes, provider applies}}
```

### When not to fan out

Small changes are done by the hub directly: one file or one area, no schema, edge or lead-pipeline change, no new route. Fan-out costs a cold context per spoke and a review of each report. Rule of thumb (Assumption, tune with the metrics below): fan out when the work has two or more independent slices, needs a second pair of eyes (schema, lead pipeline, edge), or would flood the hub context.

## 2. The 360 lifecycle

| Phase | Command | Skills loaded | Spoke(s) | Deterministic gate | Human gate | Artifact |
| --- | --- | --- | --- | --- | --- | --- |
| Plan | `/plan` | adr-writer (if a decision) | planner | `docs:check` on any doc touched | Engineer accepts plan | Plan in chat or issue |
| Specify | `/spec` | adr-writer, directus-schema-change or flyway-migration as relevant | planner (spec mode) | `docs:check` | Lead for schema-impacting specs | `docs/60-specs/SPEC-*.md`, ADR |
| Implement | `/build` | nextjs-block, directus-schema-change, flyway-migration, lead-pipeline, feature-flag, seo-guard, a11y-check | builder per area | lint, typecheck, tests, `cms:apply` idempotent, `redirects:check` | None until PR | Branch changes |
| Validate | `/review`, `/verify` | seo-guard, a11y-check | reviewer, verifier | Same gates as CI: lint, typecheck, test, `docs:check`, redirect map, schema diff, budgets, e2e | PR approval by a human owner | PR with gate evidence |
| Document | `/docs-sync` | docs-keeper, adr-writer | docs-keeper | `docs:check` 0 errors | PR review | Updated docs, ADR row |
| Release | `/release-package` | release-package | hub (verifier for gates) | Package manifest, evidence, rollback present | Client release board and provider approve and apply | Delivery package, release note |
| Operate / Incident | `/incident-update`, `/postmortem` | incident-comms, adr-writer | comms-drafter, incident-analyst (on-demand) | None (drafts); `docs:check` for a saved postmortem | A human sends; Lead owns analysis | Draft update, postmortem in `docs/70-operations/runbooks/` |

The commands live in `.claude/commands/`, the skills in `.claude/skills/<name>/SKILL.md`.

## 3. The harness

**Should every development pass through it? Yes.** Model output quality varies run to run and between engineers. If quality depends on how well someone phrased a prompt, it is not repeatable. The harness moves quality into the system: the same context, the same procedure, the same blocks and the same gates for the Lead, the Mid and the Junior.

| Layer | What it is | Where |
| --- | --- | --- |
| 1. Context | `AGENTS.md`, the docs index, smallest relevant context per task, the state layer (`docs/state/`) so a new session starts informed | `AGENTS.md`, `docs/` |
| 2. Procedure | Commands and skills encode how this team does a schema change, a migration, a release, an incident update | `.claude/commands/`, `.claude/skills/` |
| 3. Guardrails | Hooks that block before damage: secrets in writes, production contexts and credentials, `git stash`, force push to main (unless a human sets `ALLOW_FORCE_PUSH=1` in the session environment), edits to applied migrations, the em dash; and a fast docs check after docs edits | `.claude/settings.json`, `.claude/hooks/` |
| 4. Verification | Deterministic gates: typecheck, lint, tests, `docs:check`, redirect map, schema diff, budgets. The same gates run in CI, so local green means CI green | [CI/CD pipeline](../70-operations/ci-cd-pipeline.md), `/verify` |
| 5. Human | Approval policy: merge, schema, release, edge, publication, client communication | [Human approval policy](human-approval-policy.md) |

Hook behavior (Verified in this repo by piping sample payloads, see section 5): `guard-bash.sh` and `guard-write.sh` exit 2 with a stderr message to block, and exit 0 on any parse error (fail-open) so a hook bug never stops a session. Hooks are a safety net for honest mistakes, not a security boundary against a hostile agent; the real boundary is that agents hold no production credentials and humans approve.

### Deliberately not in the harness

- No autonomous merges and no auto-approval of AI review.
- No production access of any kind, and no production credentials in agent environments.
- No agent-to-agent chatter: no message bus, no shared scratch channels.
- No agent that edits CI required checks, branch protection or its own rules without a reviewed PR.

### Cost and model tiering

Decision: the hub runs on the strongest available model because it plans and judges. Spokes run on pinned cheaper models, never inherited: planner and reviewer on a higher tier (judgment-heavy, short outputs), builder, verifier and docs-keeper on a lower tier (bounded, checkable work). Small tasks skip spokes entirely. Spoke prompts compensate for the weaker model with full context, exact files, a measurable success criterion and a `VEREDICTO:` line. The hub reads the summary and confirms with grep, not by reading whole reports.

### How to measure the harness (proposals)

| Metric | Reading |
| --- | --- |
| Gate pass rate on first try | Share of PRs whose first CI run is green; rising means the procedure layer works |
| Review findings per PR (human and reviewer spoke) | Falling over time, with blockers tracked apart from nits |
| Escaped defects | Defects found after merge or in staging that a gate or review should have caught; each one yields a new check or skill step |
| Time to merge | From first commit to merge, split by change size |
| Hook blocks per week | High counts mean a skill is missing the rule; zero for months may mean the hook is dead |
| Cost per merged PR | Model spend divided by merged PRs, by tier |

Targets are not set; baselines come from the first weeks of use.

## 4. Honest limits

- **Proven in this repo:** this repository was built with the hub-and-spoke pattern: an orchestrator session split work to builder, reviewer and verifier subagents with pinned models and `VEREDICTO:` lines, with `docs:check` and the test suites as gates (Case-independent fact about this repo).
- **Scaffolded, not yet proven:** the slash commands, the eleven skills, the five agent files and the hooks were written and the hooks were exercised with sample payloads. The commands and skills have not been run across a real feature by the team.
- **Assumptions:** that the team uses Claude Code locally; that a Claude Code version supporting project commands, skills, subagents and hooks is available; that the approval and credential boundaries in the approval policy hold; that the fan-out rule of thumb is right. Command and skill names are our own definitions.
- **Not covered:** the on-demand spokes have no agent files, only skills; the CI side (Claude Code GitHub Action, CodeRabbit) is described in [AI agent workflow](ai-agent-workflow.md) and not scaffolded here; secret detection in hooks is pattern-based and misses unusual formats (gitleaks in CI is the real gate).

## 5. Hook test evidence

Sample JSON payloads were piped into each script on 2026-12-09: 22 cases, covering blocked (force push to main, `git stash`, kubectl on a production context, az on a production subscription, rewriting an existing migration, AWS key, private key, hard-coded password, em dash, `.env` write) and allowed (override variable set, feature branch push, staging context, new migration, placeholders, malformed JSON for both hooks). All matched expectations after one test-harness fix. Re-run by piping a payload such as `{"tool_input":{"command":"git stash"}}` into `.claude/hooks/guard-bash.sh` and checking exit code 2.

## Related

- [AI agent workflow](ai-agent-workflow.md)
- [Human approval policy](human-approval-policy.md)
- [Definition of done](../80-quality/definition-of-done.md)
- [CI/CD pipeline](../70-operations/ci-cd-pipeline.md)
