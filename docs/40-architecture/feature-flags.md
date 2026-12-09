---
id: ARCH-feature-flags
type: architecture
title: "Feature flags"
status: draft
confidence: verified-code
sources: [flags/flags.yaml, packages/feature-flags/src/index.ts, packages/feature-flags/src/providers.ts, scripts/check-flags.mjs, apps/web/src/lib/flags.ts, apps/lead-worker/src/worker.ts, docs/90-decisions/ADR-0014-feature-flags.md]
verified_at: n/a
updated: 2026-12-09
related: [ADR-0014-feature-flags, ADR-0009-release-strategy-and-rollback, ARCH-rendering, ARCH-availability, OPS-release-process, OPS-runbook-p0, OPS-raci, QA-dod]
---

# Feature flags

Decision: **deploy is not release** ([ADR-0014](../90-decisions/ADR-0014-feature-flags.md)). New or risky features ship dark behind a flag. A flag can be turned off in production without a deploy and without a provider ticket, and every flag declares in advance what "off" means.

## Flag types

| Type | Purpose | Default | Lifetime | Who can toggle in production |
| --- | --- | --- | --- | --- |
| `release` | Ship a new feature dark, enable gradually, then delete the flag | off | At most 60 days (CI fails after `expires`) | Owner or on-call (our RBAC role) |
| `ops-kill-switch` | Pre-approved lever to switch a capability off during an incident | on | Permanent, reviewed quarterly | On-call, pre-approved in the [P0 runbook](../70-operations/runbooks/p0-incident-runbook.md) |
| `experiment` | A/B or gradual exposure to measure an effect | off | Until the decision, then removed | Owner |
| `permission` | Gates a capability by entitlement (for example a paid or regulated feature) | per case | Long lived | Two-person rule (below) |

Initial registry (`flags/flags.yaml`, the source of truth):

| Key | Type | Default | OFF in production means |
| --- | --- | --- | --- |
| `lead-crm-delivery` | ops-kill-switch | on | The worker stops delivering. Leads are still accepted (202) and wait safely in the outbox; the backlog drains when ON again. |
| `lead-form-v2` | release | off | The v1 form renders (single step, same endpoint and payload). |
| `third-party-tags` | ops-kill-switch | on | GTM is not loaded even with consent (owner: Marketing). Used when a tag degrades Core Web Vitals or breaks a page. |

## Registry schema

Each entry in `flags/flags.yaml` has: `key` (kebab-case), `type`, `owner`, `description`, `default`, `off_behavior` (the exact fallback, required), `needs_special_handling` (`required` plus `notes` about in-flight state, data and user messaging), `affects_cache` with `cache_tags`, `created`, `expires` and `removal_ticket` (a placeholder such as `TICKET-TBD` until filed). `scripts/check-flags.mjs` enforces it in CI.

## Design examples with special off handling (not implemented)

These show why `off_behavior` is written before go-live. Both are Assumptions about future features, not client facts.

- **`quote-simulator` (release).** A new insurance quote simulator. OFF: the page shows the classic "request a quote" lead form instead. Special handling: sessions in progress finish on the simulator they started (the flag is evaluated at session start and stored in the session, so a toggle never breaks a half-filled quote); a visitor who reloads sees the lead form with a short message; quotes already issued stay valid and readable.
- **`wallet-payment-integration` (release, then permission).** A new payment or wallet integration. OFF: new payments are not offered and the existing method stays. Special handling: payments **in flight** are completed or expired by the integration, never abandoned; a reconciliation job keeps running while OFF so no charge is orphaned; user messaging explains that the method is temporarily unavailable; refunds and webhooks from the provider keep being processed. Enabling it needs the two-person rule.

Pattern for any flag that holds state: evaluate once per session or transaction, persist the choice with the entity, keep the "off" code path running for entities created while ON, and reconcile before removing the flag.

## Architecture

```mermaid
flowchart LR
  REG[flags/flags.yaml<br/>registry in git] --> CI[check-flags gate in CI]
  REG --> LIB[packages/feature-flags<br/>OpenFeature server SDK]
  subgraph Prod[Production, provider hosted]
    AC[Azure App Configuration<br/>feature management]
  end
  subgraph Local[Local and CI]
    RD[(Redis<br/>flags:overrides)]
  end
  AC --> LIB
  RD --> LIB
  LIB --> WEB[web: server components<br/>third-party-tags, lead-form-v2]
  LIB --> WRK[worker: lead-crm-delivery<br/>read on every poll]
  AC -. change event .-> HOOK[POST /api/flags/changed]
  RD -. pnpm flags:set .-> HOOK
  HOOK --> RT[revalidateTag for the flag cache tags]
```

- **Provider selection.** `initFlags({ redis })` picks `RegistryRedisProvider` when Redis is configured, otherwise registry defaults. Production wires `AzureAppConfigProvider` (a stub today with an explicit TODO and the interface it needs).
- **Evaluation is server side only.** Server components and the worker call `isEnabled`. There is no client SDK, so there is no flicker and a crawler sees the same page as a visitor.
- **Fail-safe.** A provider error (outage, malformed value, unknown key) returns the registry default and logs once per flag. Unknown keys evaluate to OFF.
- **Worker.** Evaluates `lead-crm-delivery` on every poll through a one second cache, so a toggle is seen within about a second and a restart is never needed.

## Cache interaction

The web app renders with static generation and ISR ([rendering and caching](rendering-and-caching.md)). A flag that changes markup would otherwise stay stale until the page revalidates (up to 300 s in the layout).

- Web evaluations are cached with `unstable_cache` under the tags `flags` and `flag:<key>`. Flags with `affects_cache: true` list the tags to revalidate in the registry.
- Local: `pnpm flags:set <key> on|off` writes the Redis override and calls `POST /api/flags/changed` (header `x-revalidate-secret`, body `{"key": "..."}`), which calls `revalidateTag` for the registered tags. A manual `curl` to the same route works too.
- Production: an App Configuration change event is forwarded to the same route (verify: Event Grid subscription for `Microsoft.AppConfiguration.KeyValueModified`, its webhook validation handshake and delivery latency; Assumption: the provider can create the subscription).
- Flags with `affects_cache: false` (for example `lead-crm-delivery`) change worker behavior only and need no revalidation.
- With several pods, the shared Redis cache handler already propagates tag invalidation ([rendering and caching](rendering-and-caching.md)).

## Governance

- **Who can toggle in production.** The provider hosts the App Configuration resource. Our team gets a narrowly scoped role limited to feature flag values (Assumption: an App Configuration data role scoped to flags, verify with the provider's RBAC options). It is recorded in the [RACI](../70-operations/ownership-raci.md). No other production permission is implied.
- **Kill switches are pre-approved** in the P0 runbook: the on-call may flip `lead-crm-delivery` or `third-party-tags` without a change request, then informs the provider and the flag owner. Enabling a release flag follows the owner's normal go-live decision.
- **Two-person rule for `permission` flags only.** A second human (Eng lead or the client product owner) confirms before a permission flag is enabled, because it widens who can do something. Kill switches and release flags do not need it; speed matters more.
- **Audit.** Every toggle is recorded by the Azure activity log and the App Configuration history (verify the fields and retention). Locally the toggle is a Redis write and is not audited. Incident timelines record each toggle with time and person.
- **No secrets in flags.** Flags are booleans in this design. Configuration values and credentials stay in Key Vault.

## Lifecycle

```mermaid
flowchart LR
  C[Create in registry<br/>with off_behavior and expiry] --> D[Ship dark<br/>default off]
  D --> E[Enable<br/>owner decision]
  E --> O[Observe<br/>dashboards, alerts]
  O --> R[Remove flag and old path<br/>before expiry]
  O -. problem .-> OFF[Turn off, diagnose]
  OFF --> E
```

1. **Create**: add the entry to `flags/flags.yaml` with `off_behavior`, an owner, an expiry and a removal ticket.
2. **Ship dark**: merge and deploy with the flag off. Deploy is not release.
3. **Enable**: the owner turns it on (staging first), for example after a test lead and a smoke test.
4. **Observe**: watch error rate, lead acceptance, outbox age and Core Web Vitals through the usual window.
5. **Remove**: delete the flag, the dead code path and the registry entry. CI fails release flags past `expires`.

## Testing both states

Every flag has tests for ON and OFF. Examples in the repository: `packages/feature-flags/test` (both states per flag, provider failure fallback, override precedence), `apps/lead-worker/test` (paused tick claims nothing, then drains), `apps/web/test/flags.test.tsx` (GTM id withheld when OFF, v1 and v2 forms, `/api/flags/changed`). The demo runs the kill switch end to end (see [demo runbook](../60-specs/demo-runbook.md)).

## Flag debt limits

- Release flags expire after at most 60 days; CI fails the day after `expires`.
- A flag must be referenced in code and every flag used in code must be registered (both directions are checked).
- Soft limit (Assumption): at most 10 live release flags at once; the Eng lead reviews the list in the weekly review.
- Kill switches are reviewed quarterly to confirm the off behavior still works (a game day in staging).

## Relation to blue/green

| | Deploy-level rollback ([ADR-0009](../90-decisions/ADR-0009-release-strategy-and-rollback.md)) | Feature-level off (this document) |
| --- | --- | --- |
| Lever | Switch the backend back to blue | Turn one flag off |
| Scope | The whole release | One capability |
| Who acts | The provider (they hold production) | Our on-call with the scoped role |
| Speed | Seconds to minutes after the provider acts | Seconds, about one second for the worker, ISR within revalidation |
| Use when | The release as a whole is bad, or a migration step misbehaves | One feature misbehaves and the rest of the release is fine |

Both exist. Order of preference during an incident: flag off first if the symptom maps to one flag; otherwise roll back the deploy. Database migrations are never behind a flag: they stay expand and contract ([ADR-0009](../90-decisions/ADR-0009-release-strategy-and-rollback.md)).

## Progressive exposure: feature-level canary

Decision (release class `high-uncertainty-feature`, [ADR-0009](../90-decisions/ADR-0009-release-strategy-and-rollback.md)): a new quote simulator or a wallet or payment integration is deployed with its flag OFF (dark, through the normal blue/green switch), then exposed in steps: internal users, 5%, 25%, 100%. Each step is a flag change we make ourselves (OpenFeature targeting context in the registry provider; Azure App Configuration percentage filter in production, Assumption to verify with the provider). Between steps we watch error rate, lead acceptance, outbox age and Core Web Vitals. Rollback is turning the flag off: no deploy, 0 provider steps. This is a canary at the feature level; the infrastructure canary (weighted traffic split) stays not adopted in quarter 1 because every percentage step would be a provider change. Evaluation must be sticky per visitor (a stable bucket key) so a user does not flip between variants, and the special handling of in-flight sessions still applies.

## Verify with the provider (open items)

- Azure App Configuration feature management in the provider's subscription, SKU and limits, including the percentage and targeting filters needed for progressive exposure.
- A role limited to flag values (data plane RBAC granularity), and the audit trail fields and retention.
- Event Grid subscription to the revalidation webhook, handshake and latency.
- Network path from the AKS pods to App Configuration (private endpoint) and the refresh interval of the client.
