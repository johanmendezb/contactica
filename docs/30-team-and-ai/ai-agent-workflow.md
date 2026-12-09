---
id: TEAM-ai-workflow
type: team
title: "AI agent workflow"
status: draft
confidence: proposed
sources: [AGENTS.md, docs/10-product/case-analysis.md, docs/90-decisions/ADR-0001-knowledge-architecture.md]
verified_at: n/a
updated: 2026-12-08
related: [TEAM-agent-harness, TEAM-human-approval, TEAM-ownership, ADR-0011-ai-agents-human-approval, ADR-0001-knowledge-architecture]
---

# AI agent workflow

**Decision (P16).** Agents increase the throughput of a three-person team. They advise and draft; deterministic gates decide; humans approve anything that touches production. This is the workflow used to build this repository, which is our evidence that it works at small scale (Fact: the docs, ADRs and state files in this repo were produced under `AGENTS.md`, with `docs:check` as the gate).

## 1. Development workflow

| Element | How it works |
| --- | --- |
| Entry point | `AGENTS.md` at the repo root: rules, scope, security, session close. Every agent reads it first |
| Docs as context | The `docs/` tree is the project memory. An agent loads only the smallest relevant context: `docs/state/START.md`, the index, then the one document and ADR for the task |
| Orchestrator | One session plans, splits work, and reviews summaries. It does not implement |
| Subagents | Builder, reviewer and verifier subagents, each with an explicitly pinned model that is cheaper than the orchestrator (never inherited) |
| Prompt contract | Every subagent prompt carries: full context (tree, branch, what not to touch), files to read first, a measurable success criterion, an output file, and ends with a one-line `VEREDICTO:` |
| Deterministic gate | `pnpm docs:check` plus lint, types, tests and security scans in CI decide pass or fail. The model never decides |
| Human gate | Merge, schema changes and anything for production need a named human approver |

### Tools

| Tool | Use | Boundary |
| --- | --- | --- |
| Claude Code (CLI) | Local planning, building, reviewing against repo rules | Runs on a developer machine with no production credentials |
| Claude Code GitHub Action | On-demand tasks in CI (test generation, audit reports, issue triage) | Scoped token, can open PRs and issues, cannot merge |
| CodeRabbit | Advisory PR review | Comments only; never the sole or required approver |
| Playwright MCP | End-to-end and visual checks against preview and staging | Test environments only |
| Read-only MCPs | Application Insights, GitHub issues, Search Console export | Read-only credentials, redacted output |

## 2. Dev loop

```mermaid
flowchart TD
    A[Task and acceptance criteria] --> B[Orchestrator plans and loads minimal docs]
    B --> C[Builder subagent implements]
    C --> D[Test generator adds tests from criteria]
    D --> E[Reviewer subagent checks against rules]
    E --> F{Deterministic gates: docs:check, lint, types, tests, scans}
    F -- fail --> C
    F -- pass --> G[Open PR]
    G --> H[CodeRabbit advisory comments]
    H --> I{Human review and approval}
    I -- changes requested --> C
    I -- approved --> J[Merge]
    J --> K[CI builds delivery package]
    K --> L{Human approval: Lead proposes, provider applies}
    L --> M[Production by provider]
```

The human gates are the two diamonds with a person: PR approval and release approval. Agents have no path to production.

## 3. Agents

| Agent | Purpose | Inputs and context | Tools / MCPs | Runs | Output | Human control |
| --- | --- | --- | --- | --- | --- | --- |
| Planner | Split a task into slices with acceptance criteria and risks | `AGENTS.md`, state docs, relevant ADRs, issue | Repo read | Local | Plan with criteria and a file list | Lead accepts the plan |
| Builder | Implement one planned slice on a branch | Plan, named files, coding rules | Repo read/write on a branch, test runner | Local | Branch with commits | Reviewed, gates, human approves PR |
| Reviewer | Check a diff against repo rules, docs and risks | Diff, rules, ADRs | Repo read | Local, CI | Findings list ending in `VEREDICTO:` | Advisory; reviewer human decides |
| Test generator | Turn acceptance criteria into unit, integration and Playwright tests | Criteria, specs in `docs/60-specs/` | Repo write on a branch, Playwright MCP | Local, on-demand CI | Test files in a PR | Humans review tests like code; tests must fail before the fix |
| Content migration agent | Propose WordPress to Directus field mapping and transform rules; run dry runs | WordPress export (no user data), Directus snapshot, mapping rules | Scripts in a sandbox, Directus API on non-production | Local, on-demand | Mapping proposal, dry-run report, list of anomalies | Mid approves the mapping; humans sample a percentage of items per content type (target percentage agreed in week 2, higher for financial product pages) |
| SEO audit agent | Compare crawl, Lighthouse and the redirect map after each slice | Crawl of source and target, Lighthouse CI output, redirect map in git | Crawler, Lighthouse CI, GitHub issues | CI after each slice deploy to staging, on-demand | Diff report; opens issues for lost URLs, chains, missing metadata | Junior triages; Mid confirms severity |
| Accessibility audit | Find accessibility defects in components and pages | axe results, Playwright traces | Playwright MCP, axe | CI, on-demand | Issues with element and rule | Junior triages; fixes are normal PRs |
| Incident analyst | Form hypotheses from telemetry during an incident | Alerts, timeline, runbooks, release manifest | Read-only Application Insights via MCP | On-demand during an incident | Hypotheses each with cited evidence and confidence | Lead decides; the agent cannot change anything |
| Comms drafter | Draft the 15-minute updates | Incident timeline, template, known facts | Timeline file read | On-demand during an incident | Draft status update | A human sends; Lead checks every claim |
| Postmortem assistant | Assemble the post-incident document from the timeline | Timeline, chat export, telemetry notes | Repo write on a branch | On-demand after an incident | Draft postmortem with actions | Lead and team own the analysis; the client sees the final version |

### Optional in-product agent (quarter 2)

Alt text and meta description suggestions inside Directus, as a button on the item form. The suggestion is a draft in a separate field; **an editor approves or edits it before it can be published**. It receives only public content (no leads, no personal data), and the model call goes through a gateway whose retention is agreed with client security. Not promised this quarter (see [Goals and scope](../10-product/goals-and-scope.md)).

## 4. Controls summary

- No production credentials reach any agent. Production belongs to the provider.
- MCPs are read-only. Output is redacted before it enters a prompt.
- Agent rules (`AGENTS.md`, agent definitions, prompts) are versioned and reviewed in PRs like code.
- CI gates decide pass or fail; AI output is advice.
- Full matrix and data handling rules: [Human approval policy](human-approval-policy.md) and [ADR-0011](../90-decisions/ADR-0011-ai-agents-human-approval.md).

## Related

- [Agent topology and AI engineering harness](agent-topology-and-harness.md): hub and spoke, commands, skills, hooks
- [Team ownership model](team-ownership.md)
- [Knowledge architecture ADR](../90-decisions/ADR-0001-knowledge-architecture.md)
