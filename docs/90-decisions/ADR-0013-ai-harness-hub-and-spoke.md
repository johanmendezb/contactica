---
id: ADR-0013-ai-harness-hub-and-spoke
type: decision
title: "ADR-0013: AI harness with hub-and-spoke agents"
status: draft
confidence: proposed
sources: [docs/30-team-and-ai/agent-topology-and-harness.md, AGENTS.md, .claude/settings.json]
verified_at: n/a
updated: 2026-12-09
related: [TEAM-agent-harness, ADR-0011-ai-agents-human-approval, TEAM-ai-workflow, TEAM-human-approval]
---

# ADR-0013: AI harness with hub-and-spoke agents

## Context

[ADR-0011](ADR-0011-ai-agents-human-approval.md) sets who approves what. It does not say how AI work is organized day to day. With one Lead, one Mid and one Junior (Case fact), output quality must not depend on each person's prompting skill. A provider controls production (Case fact), so guardrails must keep agents away from it. This repository was built with an orchestrator and pinned-model subagents, which is the evidence base (Fact).

## Decision

1. Hub and spoke: one orchestrator session per engineer owns plan, integration and commits (after human review); specialized subagents with pinned cheaper models and narrow tools do bounded work. Spokes never message each other.
2. Every development passes through a harness: context layer, procedure layer (commands and skills in `.claude/`), guardrail layer (hooks), verification layer (the same deterministic gates as CI), human layer (ADR-0011).
3. Small changes are done by the hub without fan-out.
4. Harness files are versioned and changed by reviewed PR like code. Metrics (first-try gate pass rate, findings per PR, escaped defects, time to merge) decide whether it stays.

Details: [Agent topology and AI engineering harness](../30-team-and-ai/agent-topology-and-harness.md).

## Alternatives considered

- **Free-form chat usage per developer.** Rejected: quality depends on the individual, no shared procedure, no guardrails, nothing auditable.
- **Fully autonomous multi-agent pipelines.** Rejected: unbounded blast radius, conflicts with ADR-0011 and with provider-owned production; accountability cannot move to a model.
- **Mesh where agents message each other.** Rejected: context drift, no single audit trail, hard to debug, cost grows with chatter.

## Consequences

- Positive: repeatable quality across seniority levels, bounded cost through model tiers, safety net against common mistakes.
- Negative: harness maintenance is real work; hooks can false-positive (for example the secret pattern); the hub is a throughput bottleneck and a single point of review.
- Follow-ups: validate the commands and skills on a real feature; add agent files for on-demand spokes if used; collect the proposed metrics; Lead approves moving this ADR to current.
