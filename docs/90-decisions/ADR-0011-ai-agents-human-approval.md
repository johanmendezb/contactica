---
id: ADR-0011-ai-agents-human-approval
type: decision
title: "ADR-0011: AI agents with human approval and deterministic gates"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, AGENTS.md]
verified_at: n/a
updated: 2026-12-08
related: [TEAM-ai-workflow, TEAM-human-approval, ADR-0001-knowledge-architecture]
---

# ADR-0011: AI agents with human approval and deterministic gates

## Context

The case asks for freedom to propose AI agents, with human controls that guarantee quality and security (Case fact). The team is one Lead, one Mid and one Junior. A provider controls production and the client is a financial-services organisation with zero tolerance for outages (Case fact). Agents must raise throughput without moving accountability or exposing data.

## Decision

1. Agents advise and draft. Deterministic CI gates decide pass or fail. Humans approve merge, schema changes, releases, edge changes, CMS publication, client communication and incident closure.
2. Agents never hold production credentials; MCPs are read-only; data is redacted and contains no PII or secrets.
3. Orchestrator plus builder, reviewer and verifier subagents with explicitly pinned cheaper models, measurable success criteria and a `VEREDICTO:` line.
4. AI PR review (CodeRabbit) is advisory and never the sole approver.
5. Agent rules are versioned in git and reviewed in PRs.
6. In-product AI (alt text, meta descriptions) is deferred to quarter 2 and only as editor-approved drafts.

Details: [AI agent workflow](../30-team-and-ai/ai-agent-workflow.md) and [Human approval policy](../30-team-and-ai/human-approval-policy.md).

## Alternatives considered

- **Autonomous agents with write access to pipelines or environments.** Rejected: unbounded blast radius, and the provider owns production anyway.
- **No AI.** Rejected: a three-person team needs the throughput for test generation, audits and migration checks.
- **AI review as a required approver.** Rejected: non-deterministic and not accountable.

## Consequences

- Positive: speed with bounded risk; the controls are reviewable and testable.
- Negative: human review remains the throughput limit; agent prompts need maintenance.
- Follow-ups: agree model retention terms with client security; set sampling percentages for migration review in week 2.
