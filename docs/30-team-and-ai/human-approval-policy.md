---
id: TEAM-human-approval
type: team
title: "Human approval policy"
status: draft
confidence: proposed
sources: [AGENTS.md, docs/10-product/case-analysis.md]
verified_at: n/a
updated: 2026-12-08
related: [TEAM-ai-workflow, TEAM-ownership, ADR-0011-ai-agents-human-approval]
---

# Human approval policy

**Decision.** AI agents may draft, analyse and propose. Humans approve every action that changes shared or production state. Deterministic gates, not models, decide whether a change is acceptable. Rationale: the client has zero tolerance for outages (Case fact), a provider controls production (Case fact), and accountability cannot move to a model.

## 1. Approval matrix

| Action | Agent allowed? | Approval needed | Who approves |
| --- | --- | --- | --- |
| Write code and tests on a branch | Yes | None until PR | n/a |
| Open a PR | Yes | None | n/a |
| Merge to main | No | Human approval plus green gates | Another team member (Mid reviews Junior; Lead reviews high-impact) |
| Schema change (Directus snapshot or Flyway) | Draft only | Design review, then PR approval | Lead |
| Run a data migration against non-production | Yes, in a sandbox | Mapping approved by a human beforehand | Mid |
| Run a data migration against production | No | Part of the release package | Lead proposes, client release board and provider approve |
| Production deploy | No | Formal release approval; the provider applies the package | Client approval flow and provider |
| Edge or WAF change | No (can draft a diff) | Edge contract tests pass; change calendar entry | Provider owns, Lead reviews |
| Publish content in the CMS | No | Editor approval (AI suggestions are drafts) | Client editor |
| Send client communication | Draft only | Human reads, edits and sends | Lead or deputy |
| Close an incident | No | Service verified by synthetic checks and a person | Lead with client acknowledgement |
| Remove a tag or pixel | No | Business owner sign-off | Marketing, Data or Media owner |
| Change agent rules or prompts | Draft only | PR review like code | Lead |

Assumption: the client release board and lead time in the third column are to be confirmed (see [Open questions](../state/OPEN-QUESTIONS.md), question 9).

## 2. Data handling rules

| Rule | Detail |
| --- | --- |
| No secrets in prompts or files | Use placeholders; secret scanning runs in CI |
| No PII in prompts | Leads, form submissions and user identifiers never enter a prompt, fixture or log; the content migration agent works on content exports without user data |
| Redaction | Telemetry and logs are redacted (emails, phone numbers, identifiers) before an agent sees them |
| Read-only credentials | MCP and API access given to agents is read-only and scoped to non-production, except Application Insights read access granted by the provider |
| No production credentials | Agents never receive them; neither does our team (the provider applies releases) |
| Versioned agent rules | `AGENTS.md`, agent definitions and prompt files are in git and changed by reviewed PR |
| Model retention | Any model service used with client content must have retention terms accepted by client security (Assumption: to be agreed in week 1 to 2) |
| Traceability | Agent-authored commits and reports say so in the PR description |

## 3. What gates decide, what AI advises

| Deterministic gates decide | AI advises |
| --- | --- |
| Lint, types, unit, integration and E2E results | Review comments and risk spotting |
| `docs:check` | Draft test cases, draft docs |
| Redirect map test: no 404s, no chains | Redirect suggestions for unmapped URLs |
| Lighthouse and Core Web Vitals budgets | Explanations of regressions |
| axe accessibility results | Suggested alt text (editor decides) |
| Secret, dependency, image and SAST scans | Triage of scan findings |
| Schema drift check and Flyway validation | Migration drafts |
| Edge contract tests | Incident hypotheses and update drafts |

A failing gate cannot be overridden by an agent, and a passing AI review does not replace a failing gate or a missing human approval.

## Related

- [AI agent workflow](ai-agent-workflow.md)
- [ADR-0011](../90-decisions/ADR-0011-ai-agents-human-approval.md)
