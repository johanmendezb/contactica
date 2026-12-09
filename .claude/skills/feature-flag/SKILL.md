---
name: feature-flag
description: Use when adding, changing, toggling or removing a feature flag (flags/flags.yaml, packages/feature-flags), or when a new or risky feature must ship dark behind a flag.
---

# Feature flag

Decision: deploy is not release (ADR-0014). New or risky features ship behind a flag that can be turned off in production without a deploy and without a provider ticket.

## Procedure (add a flag)
1. Read docs/40-architecture/feature-flags.md and ADR-0014.
2. Add the entry to `flags/flags.yaml`: key (kebab-case), type, owner, description, default, **off_behavior** (exact fallback), needs_special_handling (in-flight state, data, user messaging), affects_cache with cache_tags, created, expires (release flags at most 60 days) and a removal_ticket placeholder.
3. Design the OFF path first. If the feature holds state (a session, a payment, a quote), evaluate the flag once per session or transaction and persist the choice with the entity.
4. Evaluate on the server only: `isEnabled('key')` in the worker or `flagEnabled('key')` in web server components. Never add a client-side SDK.
5. If the flag changes ISR output, set `affects_cache: true` and list the tags; the toggle revalidates them through `POST /api/flags/changed`.
6. Test both states (ON and OFF), plus the fail-safe default. Keep the old code path until the flag is removed.
7. Document the flag in the change request: key, off_behavior, who enables it.

## Procedure (toggle locally)
`pnpm flags:list`, `pnpm flags:set <key> on|off|default` (Redis override, effective within about 1 second, no restart). Production toggles are done by the on-call in Azure App Configuration with the scoped role, never from code or a laptop.

## Procedure (remove)
Delete the flag from the registry, the evaluation call and the dead code path, plus the test for the removed state. Reconcile any state created while ON before removing.

## Gate
`node scripts/check-flags.mjs`, `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm docs:check`.

## Never
Skip `off_behavior`; put secrets or configuration values in a flag; put a database migration behind a flag; leave a release flag past its expiry; toggle production from an agent (humans approve anything that touches production).
