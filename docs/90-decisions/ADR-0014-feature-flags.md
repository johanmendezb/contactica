---
id: ADR-0014-feature-flags
type: decision
title: "ADR-0014: Feature flags, deploy is not release"
status: draft
confidence: proposed
sources: [docs/90-decisions/ADR-0009-release-strategy-and-rollback.md, docs/40-architecture/rendering-and-caching.md, flags/flags.yaml, packages/feature-flags/src/index.ts, scripts/check-flags.mjs]
verified_at: n/a
updated: 2026-12-09
related: [ADR-0009-release-strategy-and-rollback, ADR-0010-third-party-scripts-and-consent, ADR-0012-availability-layers, ARCH-feature-flags, ARCH-rendering, OPS-release-process, OPS-runbook-p0, OPS-raci]
---

# ADR-0014: Feature flags, deploy is not release

## Context

- Case fact: production is controlled by an external provider; every production release needs formal approval and coordination, and our team has no direct server access.
- Decision (project owner, binding): **deploy is not release.** A release that looks fine today can fail days later, when edge cases or real usage appear. New or risky features therefore ship behind a feature flag that can be turned off in production **without a deploy and without a provider ticket**, while we diagnose.
- [ADR-0009](ADR-0009-release-strategy-and-rollback.md) gives us a fast deploy-level rollback (switch the backend back to blue), but that undoes everything in the release and still needs the provider to act. Many incidents are one feature: a degraded tag, a new form, a CRM that misbehaves. We need a smaller lever that our on-call can pull alone.
- Turning a feature off is not always harmless. A quote simulator, a payment or wallet integration, or a service with in-flight state needs a designed "off" path. That path must exist before go-live, not be invented during an incident.

## Decision

1. **Standard API: OpenFeature (server SDK)**, wrapped in one shared package, `@contactica/feature-flags`, with a typed helper `isEnabled(key, ctx)`.
2. **Production provider: Azure App Configuration feature management** (Assumption: it is available in the provider's Azure subscription; exact capabilities marked "verify" in [the architecture document](../40-architecture/feature-flags.md)). The resource is hosted by the provider. Our team gets a narrowly scoped RBAC role that can toggle flags only (agreed in the [RACI](../70-operations/ownership-raci.md)). Every toggle is audited by the Azure activity log and the App Configuration history (verify the retention).
3. **Local and CI provider: `RegistryRedisProvider`.** Value = Redis runtime override if present, otherwise the registry default. A toggle takes effect without a restart, which mimics App Configuration. The production provider is a documented stub (`AzureAppConfigProvider`) until the resource exists.
4. **Registry in git: `flags/flags.yaml`.** Each flag declares key, type (release, ops-kill-switch, experiment, permission), owner, description, default, **`off_behavior`** (the exact fallback), `needs_special_handling`, `affects_cache` with its tags, created, expires (release flags at most 60 days) and a removal ticket. The registry is the contract; the provider only holds the current value.
5. **CI gate `scripts/check-flags.mjs`:** valid schema, unique keys, off_behavior present, expired release flags fail the build, every flag used in code exists in the registry and every registered flag is used in code.
6. **Server-side evaluation only.** No client SDK, no flicker, no SEO divergence between what a crawler and a visitor see. Flags that change ISR pages revalidate their tags on toggle (`POST /api/flags/changed`).
7. **Fail-safe.** If the provider errors, `isEnabled` returns the registry default and logs once per flag. Defaults are chosen so that the failure mode is the safe one.
8. **Initial flags:** `lead-crm-delivery` (ops kill switch), `lead-form-v2` (release), `third-party-tags` (ops kill switch, owner Marketing). Design examples, not implemented: `quote-simulator` and `wallet-payment-integration`.

## Alternatives considered

| Option | Why not |
| --- | --- |
| Configuration through environment variables and a redeploy | A toggle becomes a release: provider ticket, approval and a rollout. That is exactly the delay a kill switch must avoid. Keep env vars for static configuration only. |
| Hosted flag service (LaunchDarkly, Unleash, GrowthBook) | Capable, but a new vendor with its own data processing agreement, network egress from the provider's cluster and a second audit trail, for a client in financial services (Assumption: regulated). Azure App Configuration is already inside the client's cloud boundary. OpenFeature keeps the door open: swapping the provider changes one class, not the call sites. |
| Homegrown flag table in PostgreSQL | Cheap to start, but we would own the UI, RBAC, audit, caching and change events, and the leads database must stay simple (Flyway-owned, N-1 compatible). It also couples flag availability to the database we most want to keep working during an incident. |
| Directus "feature flags" collection | The 25 collection cap is already used (24 of 25), and a content editor role must not be able to switch operational kill switches. |

## Consequences

- Positive: our on-call can mitigate a feature-level incident in seconds without the provider; every flag has a written off behavior; flag debt is bounded by expiry in CI; two release levers coexist (deploy-level and feature-level, see [ADR-0009](ADR-0009-release-strategy-and-rollback.md)).
- Negative: every flag doubles a code path to test; a provider outage must degrade safely (hence defaults); the production wiring depends on a provider-hosted resource we do not control yet (open ask in week 1: create the resource, grant the RBAC role, route change events to `/api/flags/changed`).
- Progressive exposure (release class `high-uncertainty-feature`, [ADR-0009](ADR-0009-release-strategy-and-rollback.md)): the same flags carry feature-level canary steps (internal users, 5%, 25%, 100%) through OpenFeature targeting and the App Configuration percentage filter, which replaces the need for an infrastructure canary in quarter 1.
- Follow-ups: replace the stub with the real client when the resource exists; add the outbox age alert that protects `lead-crm-delivery`; revisit hosted services only if we need experimentation analysis (percentage rollouts are covered by the App Configuration filter; verify it with the provider).
