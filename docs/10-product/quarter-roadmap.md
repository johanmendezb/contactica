---
id: PROD-quarter-roadmap
type: product
title: "Quarter roadmap"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/state/OPEN-QUESTIONS.md]
verified_at: n/a
updated: 2026-12-08
related: [PROD-goals-scope, PROD-stakeholders, TEAM-ownership, STATE-open-questions, PROD-case-analysis]
---

# Quarter roadmap

Decision: a proposal for 12 weeks, in five phases. Dates are relative (weeks) because the start depends on the client decisions below. Owners: **L** Lead, **M** Mid, **J** Junior.

```mermaid
gantt
    title Quarter plan (12 weeks)
    dateFormat  YYYY-MM-DD
    axisFormat  W%W
    section Phase 0
    Discovery and alignment        :p0, 2027-01-04, 14d
    section Phase 1
    Foundation                     :p1, after p0, 14d
    section Phase 2
    First slice build              :p2, after p1, 21d
    section Phase 3
    Controlled rollout             :p3, after p2, 14d
    section Phase 4
    Expand and optimize            :p4, after p3, 21d
```

The calendar dates are placeholders to render the chart; only the durations matter.

## Phases

### Phase 0: Discovery and alignment (weeks 1-2)

- **Goals:** decisions, access and baselines.
- **Deliverables:** Directus license decision; provider access model (read-only telemetry, staging, edge as code); baselines (CWV, traffic, leads); URL inventory; tag inventory with owners; release approval path documented.
- **Owners:** L decisions and provider access; M URL inventory and content volume; J baseline measurements and tag list.
- **Exit criteria:** license decision recorded; staging and telemetry access granted or a workaround agreed; baselines published; targets for success measures agreed.
- **Provider dependencies:** staging, read-only Application Insights, edge ownership information.

### Phase 1: Foundation (weeks 3-4)

- **Goals:** a working pipeline and an empty but real platform.
- **Deliverables:** monorepo and CI gates; delivery package v0 rehearsed on staging; environments; Directus with the base content model; Next.js skeleton; edge route design.
- **Owners:** L CI/CD, package, environments; M Directus data layer; J block library start and accessibility checks in CI.
- **Exit criteria:** a package applied to staging by the provider including a rollback rehearsal.
- **Provider dependencies:** AKS and ingress, Redis, PostgreSQL, applying the first package.

### Phase 2: First slice (weeks 5-7)

- **Goals:** lead capture flow and one content area built and verified on staging.
- **Deliverables:** form definitions as content; lead outbox, worker and CRM adapter; page rendering for the slice; redirect map tested in CI; SEO metadata and structured data; validation report; edge contract tests.
- **Owners:** L lead pipeline and contract tests; M rendering, migration scripts, redirect map; J blocks, metadata, validation reports.
- **Exit criteria:** all gates green; redirect test shows no 404s or chains; validation report accepted; client security review done.
- **Provider dependencies:** edge route in staging, CRM test environment, change calendar entry.

### Phase 3: Controlled production rollout (weeks 8-9)

- **Goals:** the first slice live without incident and reversible.
- **Deliverables:** release package approved; staged traffic switch by route; change freeze after go-live; monitoring dashboards; P0 runbook rehearsed.
- **Owners:** L release and provider coordination; M content verification and SEO monitoring; J accessibility and metadata checks on production URLs.
- **Exit criteria:** observation window passed with no regression in leads, errors or SEO signals; rollback proven in rehearsal.
- **Provider dependencies:** formal release approval, applying the package, edge change under the contract tests.

### Phase 4: Expand and optimize (weeks 10-12)

- **Goals:** second slice and performance work.
- **Deliverables:** next slice by value order; tag cleanup with owner sign-off; performance budget enforced; retro and updated backlog; quarter 2 options (server-side tagging, in-product AI, multi-region) evaluated against data.
- **Owners:** L planning and provider; M next slice; J validation reports and accessibility.
- **Exit criteria:** second slice released or ready with evidence; measures compared with baselines.
- **Provider dependencies:** a second release window.

## Critical path

Directus license decision, then staging and provider-applied package, then the lead pipeline and first slice, then formal release approval, then the production route switch. A delay in any of the first three moves every later phase.

## Top provider dependencies

1. Staging that mirrors production, and permission to rehearse the package.
2. Edge routes as versioned infrastructure as code with a last-known-good version.
3. Read-only Application Insights access.
4. Kubernetes platform availability (AKS, Gateway API, Redis) or the agreed alternative.
5. A release approval lead time we can plan around (Assumption: about one week).

## Not promised

See [Goals and scope](goals-and-scope.md): all microsites, multi-region, server-side tagging, in-product AI.

## Decisions needed from the client in week 1

From [Open questions](../state/OPEN-QUESTIONS.md):

| # | Decision | Why now |
| --- | --- | --- |
| 1 | Commercial Directus license (Team or Enterprise) | Procurement is on the critical path |
| 2 | Edge routes managed as IaC by the provider | Slices and rollback depend on it |
| 3 | Provider runs AKS, Gateway API, managed Redis | Runtime choice |
| 7 | Staging mirroring production | Rehearsal of the package |
| 9 | Release approval flow, approvers and lead time | Release cadence |
| 6 | Read-only Application Insights and Search Console | Observability and URL inventory |
| 10 | Baselines for CWV, traffic and leads | Success targets |
