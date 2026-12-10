---
id: TEAM-ownership
type: team
title: "Team ownership model"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/10-product/case-brief.md]
verified_at: n/a
updated: 2026-12-08
related: [PROD-case-analysis, PROD-quarter-roadmap, TEAM-ai-workflow, TEAM-human-approval, ADR-0011-ai-agents-human-approval]
---

# Team ownership model

**Decision (P15).** The team is one Lead, one Mid-level developer and one Junior (Case fact: "1 Mid-level developer and 1 Junior"). We delegate **ownership of outcomes**, not tickets. Each person owns a workstream, decides inside clear limits, and knows which work needs a pair. The team size is a case fact; everything else here is our proposal.

## 1. Ownership by outcome

| Workstream | Outcome that must be true | Owner |
| --- | --- | --- |
| Architecture and ADRs | Every structural choice is written, reasoned and reversible | Lead |
| CI/CD and delivery package | The provider receives a versioned, evidenced package it can apply without questions | Lead |
| Provider interface | One channel, a weekly sync (daily in go-live weeks), no surprises at the edge | Lead |
| Test strategy and CI gates | Quality is decided by deterministic gates, with each test layer owned by one person (section 2b) | Lead |
| Lead pipeline (critical path) | A lead accepted is never lost, duplicates are prevented | Lead |
| Content rendering and migration | Migrated pages render correctly, keep their URLs and their SEO value | Mid |
| Block component library | Reusable, accessible blocks that editors can compose | Junior |
| SEO metadata and accessibility checks | Metadata, structured data and accessibility are checked on every slice | Junior |
| Migration validation reports | Evidence that migrated content matches the source | Junior |
| Incident technical lead | Service restored or rolled back inside the agreed window | Lead (Mid is deputy) |

## 2. Per person

### Lead

| Dimension | Content |
| --- | --- |
| Owns | Architecture and ADRs; CI/CD and the delivery package; provider interface (weekly sync, daily in go-live weeks; change calendar, access requests); test strategy and CI gates, contract tests (CRM adapter, edge contract suite with the provider) and release verification; the lead pipeline critical path (form submission, outbox, `lead-worker`, CRM adapter); final review of high-impact PRs; incident technical lead role |
| Decides alone | Technology and structure inside the locked decisions; release go/no-go proposal to the provider; rollback trigger during an incident; what is paired and what is delegated |
| Decides with others | Scope changes with the client; edge and WAF changes with the provider; content model changes with the Mid; anything touching leads or consent with client security/compliance |
| Paired on | Not applicable as a receiver; pairs as the senior side on the risky items in section 3 |

### Mid

| Dimension | Content |
| --- | --- |
| Owns | The content rendering and migration workstream end to end: Directus data layer, page builder rendering in Next.js, WordPress content migration scripts, the redirect map; integration tests, the E2E critical journeys suite and the per-slice regression suite (section 2b); second reviewer for the Junior's PRs; deputy incident technical lead |
| Decides alone | Rendering mode per page type inside the agreed policy (SSG/ISR/SSR); migration script design; slice-internal ordering of content types; naming and structure of data-layer code |
| Decides with the Lead | New collections or fields (schema change); anything that changes a public URL; cache and revalidation strategy; adding a dependency |
| Paired on | Redirect map go-live per slice; Directus permissions and flows; first run of a migration against real content |

### Junior

| Dimension | Content |
| --- | --- |
| Owns | The block component library; SEO metadata and structured data components; accessibility checks (axe in CI plus manual keyboard pass); migration validation reports (source versus target comparison); unit tests of the block library, SEO regression checks and test fixtures/seed data, paired with the Mid on E2E (section 2b) |
| Decides alone | Component internals, styling and naming within the design tokens; test cases for their own components; report format |
| Decides with the Mid | Block props that affect the data layer; how a validation failure is classified |
| Paired on | First slice of every new area; anything in section 3; the first production release |

## 2b. Testing ownership

**Decision.** Every engineer writes unit tests for their own code; this is part of the Definition of Done (see [Testing strategy](../80-quality/testing-strategy.md)). Beyond that, each test layer has one owner.

| Owner | Tests owned |
| --- | --- |
| Every engineer | Unit tests for their own code (Definition of Done) |
| Mid | Integration tests (Directus data layer, leads route against a real database, worker against a mock CRM); E2E critical journeys suite (Playwright: page render, form submit, redirects); regression suite per migration slice (URL parity, rendered HTML and metadata diff, old versus new) |
| Junior | Unit tests of the block component library; accessibility checks (axe in CI plus a manual keyboard pass); SEO regression checks (metadata, canonical, JSON-LD, redirect map); test fixtures and seed data; paired with the Mid on E2E |
| Lead | Test strategy and CI gates; contract tests (CRM adapter, edge contract suite with the provider); release verification |

## 3. Too risky to delegate without pairing

Pairing means a second person is present while the work is written, not only at review.

| Item | Why it is risky | Pair |
| --- | --- | --- |
| Redirect map for a slice going live | A wrong rule silently loses organic traffic | Mid + Lead |
| Schema migrations (Flyway or Directus snapshot) | Hard to reverse; blue and green share the databases | Lead + author |
| Lead form validation, consent and the CRM adapter | A defect loses or duplicates leads | Lead + author |
| Edge and WAF contract tests | The case P0 originates at the edge | Lead + provider liaison |
| Directus permissions and public role | Data exposure | Lead + Mid |
| Delivery package contents and rollback steps | The provider acts on it without us | Lead + Mid |
| Tag and pixel removal | Marketing attribution depends on it; needs owner sign-off | Lead + Marketing/Data owner |
| Incident communication to the client | Tone and accuracy under pressure | Lead + deputy |

## 4. Growth path

| Role | Direction this quarter | Evidence it is working |
| --- | --- | --- |
| Lead | From author to multiplier: write the decision, not the code; delegate rendering end to end | Share of PRs reviewed inside the SLA; ADRs written before the work, not after |
| Mid | From implementer to workstream owner, then deputy technical lead for incidents | Runs a slice from migration to production without Lead rewrites; leads a design review |
| Junior | From component work to owning quality evidence (SEO, accessibility, validation) | Reports are trusted by the Mid and Lead without re-checking; owns a block family end to end |

## 5. Cadence

| Ritual | Frequency | Purpose |
| --- | --- | --- |
| Planning and risk review | Weekly (45 min) | Pick the week's outcomes, re-read the risk table in [Case Analysis](../10-product/case-analysis.md) |
| Design review | Per high-impact change, before coding | Review a short ADR or design note for schema, edge, lead pipeline, public URLs |
| PR review | Continuous, see criteria below | Quality and shared knowledge |
| Pairing | Scheduled slots for the items in section 3 | Spread risk and knowledge |
| Slice demo | At the end of each slice | Show working software to Marketing and the client |
| Provider sync | Weekly (30 min); daily during go-live and freeze weeks | Release calendar, access, edge changes, open requests, incident follow-ups (rationale below) |
| Retro | After each slice release | One change to the process, written in the docs |

### PR review criteria

1. The PR links its acceptance criteria and the CI gates are green (see [Human approval policy](human-approval-policy.md)).
2. Docs changed with the code (`docs:check` passes).
3. Schema, URL, edge, consent or lead changes are flagged and routed to the Lead.
4. Tests cover the acceptance criteria; no skipped tests without a linked issue.
5. No secrets, no PII in logs or fixtures.
6. Rollback path stated for anything that reaches production.

### Why the provider sync is weekly, and daily in go-live weeks

**Decision.** Weekly provider sync, daily in go-live and freeze weeks. Rationale:

- Provider changes need lead time because they go through formal approvals.
- A fixed weekly slot keeps a joint change calendar, which avoids uncoordinated edge changes like the one in the P0 scenario.
- The slot reviews pending changes, access and observability requests, and incident follow-ups.
- It switches to daily during go-live and freeze weeks, when the risk of an uncoordinated change is highest.
- An ad hoc channel stays open for blockers between syncs.

## 6. How the Lead avoids being the bottleneck

| Mechanism | How it works |
| --- | --- |
| ADRs | Decisions are written once in `docs/90-decisions/`; the team applies them without asking |
| Review SLA | Decision: first review within one working day for normal PRs; same day for blocking fixes. Targets to confirm with the team in week 1 |
| Mid as second reviewer | The Mid reviews the Junior's PRs first; the Lead reviews only the high-impact categories in section 3 |
| Decision rights table | Section 2 states what each person decides alone, so routine choices do not queue |
| Agents as first pass | AI review and generated tests run before a human looks (advisory only, see [AI agent workflow](ai-agent-workflow.md)) |
| Deputy role | The Mid can run an incident bridge and the provider sync when the Lead is absent |

## Related

- [AI agent workflow](ai-agent-workflow.md)
- [Human approval policy](human-approval-policy.md)
- [Quarter roadmap](../10-product/quarter-roadmap.md)
