---
id: OPS-release-process
type: operations
title: "Release process"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-09
related: [ARCH-feature-flags, ADR-0014-feature-flags, OPS-delivery-package, OPS-ci-cd, OPS-edge-change-governance, OPS-raci, OPS-observability, ARCH-availability]
---

# Release process

Case fact: every production release needs formal approval and coordination with the provider. Decision: the default strategy for the public web is blue/green with a single switch, and the strategy is chosen by the release class declared in the package (see [ADR-0009](../90-decisions/ADR-0009-release-strategy-and-rollback.md)); separately, we classify each release by risk, and the risk class decides the approval depth and the observation window. Lead time for approval is an Assumption (about one week, open question 9 in the case analysis); the process below is designed so the approver can decide from the package alone.

## Release classes

The release class chooses the deployment strategy. It is declared in `release.json` (`release_class`, default `standard`) by the engineer preparing the package, and approved in the change request by the tech lead and the provider change approver. CI (`scripts/check-release-class.mjs`) rejects a class the diff contradicts: for example `low-risk-patch` is rejected when migrations, `flags/flags.yaml`, the Directus snapshot, API contracts or the lead contract changed, and `hotfix` needs an incident id. Pull requests declare the class with a label `release-class:<name>`.

| Class | Examples | Strategy | Rollback | Provider steps |
| --- | --- | --- | --- | --- |
| `standard` (default) | New feature, dependency upgrade | Blue/green single switch, verified via the preview hostname before traffic | Switch back to blue, seconds | 1 change |
| `low-risk-patch` | Copy or style change, minor dependency patch. No schema change, no flag change, no behavior change, proven by gates (contract tests unchanged, no migration files, no `flags.yaml` diff) | Rolling update of the active color (`maxUnavailable: 0`, `maxSurge: 25%`) | `kubectl rollout undo`, minutes | 1 change, cheaper and faster |
| `hotfix` | Fix during a P0 or P1 | Expedited blue/green: smoke tests on the preview host only, short observation window | Switch back to blue, seconds (in case the fix is wrong) | 1 change with emergency approval |
| `high-uncertainty-feature` | New quote simulator, wallet or payment integration | Blue/green deploy with the feature OFF (dark), then progressive exposure by feature flag: internal users, 5%, 25%, 100% (OpenFeature targeting, App Configuration percentage filter) | Turn the flag off, no deploy | 0 to progress: we control exposure |
| `schema-change` | Add or rename a column | Expand/contract across releases, each release `standard` | Deploy the N-1 compatible version | Per class |
| `edge-change` (provider) | WAF or CDN rule | Detection mode first, plus edge contract tests | Redeploy the previous IaC version | Provider |
| `cms-worker` | Any change to Directus or the lead-worker | Rolling update (platform default) | `kubectl rollout undo` | 1 change |

Progressive exposure of a risky feature is feature-level canary by flag (we control every step), not an infrastructure canary (every percentage step would be a provider change; not adopted in quarter 1). See [feature flags](../40-architecture/feature-flags.md). When in doubt, declare `standard`.

## Risk classes

The risk class below is a second axis: it sets approval depth and the observation window, whatever the release class.

| Class | Examples | Strategy | Rollback | Observation window and verification |
| --- | --- | --- | --- | --- |
| Low | Content-model-neutral code fix, copy or style change, dependency patch, new block without schema change | Blue/green single switch: green verified on the internal preview hostname, then one atomic backend switch | Switch the backend back to blue, seconds, no redeploy | Short observation window (for example 30 minutes); smoke and external checks |
| High | New slice going live, lead pipeline change, expand migration, change to rendering or caching, new third-party script | Same blue/green single switch; the class changes only the approvals and the window | Switch the backend back to blue; for a migrated slice, route flip back at the edge | Staging rehearsal including rollback; test lead through the real edge; longer observation window (for example 60 minutes or more) |
| Edge change | Front Door route, rule set or WAF policy change (ours or the provider's) | Treated as a release under [edge change governance](edge-change-governance.md) | Redeploy the previous known-good IaC version | Edge contract test suite after the change, then again after propagation (WAF up to about 20 minutes; External verification Q16) |
| Contract (database) | Dropping or tightening columns after expand | Its own release, only after no running version uses the old shape | Fix forward (no undo) | Verified by N-1 compatibility checks in CI |

Decision: Directus and the lead-worker use the plain Kubernetes rolling update (platform default, not a second release strategy; they are not on the public request path). When in doubt, classify up. An expand migration is always High, even if the code change is tiny.

## Deploy is not release: feature flags

Decision ([ADR-0014](../90-decisions/ADR-0014-feature-flags.md)): a deploy puts code in production; a release exposes it. New or risky features (a new form, a new integration, a new third-party script) ship **dark behind a flag** and are enabled afterwards by their owner. This gives a second, smaller rollback lever next to the blue/green switch.

- The change request lists each new flag with its `off_behavior` (from `flags/flags.yaml`) and who enables it. Shipping dark is a deploy-level approval; enabling a flag is the owner's go-live decision, recorded in the release note.
- Turning a flag **off** in production needs no deploy and no provider ticket: our on-call uses the scoped role (see [RACI](ownership-raci.md)). Kill switches are pre-approved in the [P0 runbook](runbooks/p0-incident-runbook.md).
- High risk classes that touch a user-visible feature or an integration should ship behind a flag by default. Database migrations are never behind a flag.
- Flags are removed within 60 days; CI (`scripts/check-flags.mjs`) fails on expired release flags. Details: [feature flags](../40-architecture/feature-flags.md).

## Change request with the provider

Every production change, including the provider's own edge changes, travels as a change request.

| Field | Content |
| --- | --- |
| Identifier and version | Package version from `release.json` |
| Release class and risk class, with reason | Release class from the matrix above (strategy), risk class from the table below (approvals and window); incident id for `hotfix` |
| Window | Proposed date, time and duration; outside freeze windows |
| What changes | Release note, migrations, edge impact |
| Evidence | Link to `evidence/` and the staging rehearsal result |
| Rollback | Pointer to `ROLLBACK.md`, who triggers it, and the decision deadline |
| People | Named contacts on both sides during the window, including an on-call at the provider |
| Approvals | Provider technical approval and client business approval, recorded with date |

## Freeze windows

Decision (proposals to agree jointly):

| Window | Rule |
| --- | --- |
| Post go-live freeze | After the first go-live of any slice, no non-emergency change to that slice and no edge change for a fixed period (proposal: 5 working days), because the case P0 occurred 2 hours after the first go-live following an edge change |
| Business calendar freezes | Periods the client marks as critical (campaigns, regulatory dates). Assumption: the client owns this calendar |
| Edge freeze during incidents | The provider freezes edge changes when a P0 is declared (see [P0 runbook](runbooks/p0-incident-runbook.md)) |
| Friday and eve-of-holiday | No High or Edge releases unless the client and provider both agree in the change request |

Emergency fixes may bypass the freeze only with the approvals above and the shortened `@critical` E2E subset; the gates are never skipped.

## Checklist

### Before

- [ ] All blocking gates green on the release commit; package built and signed
- [ ] Staging rehearsal done with this exact package: smoke, E2E, edge contract tests, rollback
- [ ] Release class declared in `release.json` and accepted by `check-release-class`; risk class assigned; strategy matches
- [ ] Migrations reviewed: expand only, N-1 compatible, fix-forward path written
- [ ] New or risky feature is behind a registered flag with `off_behavior` written and tested in both states
- [ ] Third-party script changes have owner sign-off (see [ADR-0010](../90-decisions/ADR-0010-third-party-scripts-and-consent.md))
- [ ] Change request approved by both keys; window outside freezes
- [ ] No pending or overlapping edge change on the joint calendar
- [ ] External checks and dashboards confirmed healthy before starting
- [ ] Contacts and on-call confirmed on both sides

### During

- [ ] Provider verifies signatures, applies in the fixed order (see [delivery package](delivery-package.md))
- [ ] Smoke on green before any traffic
- [ ] One approved backend switch from blue to green; watch error rate, latency, lead acceptance through the window
- [ ] A test lead submitted through the real edge and seen in the CRM or its sandbox
- [ ] Any red signal: stop, roll back first, diagnose second

### After

- [ ] Flags enabled in this release are observed through the window; removal ticket filed for release flags
- [ ] Observation window completed with blue retained, then blue scaled to zero
- [ ] External synthetic checks and CWV field data show no regression
- [ ] Outbox age and dead letters normal
- [ ] Release note updated with approvals and result; package marked as known-good
- [ ] Blue retired and contract migration scheduled as a later release, if applicable
- [ ] Short retrospective if anything surprised us; lessons go to the docs
