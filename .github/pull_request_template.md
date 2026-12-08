## What and why

<!-- One or two sentences. -->

## Links

- Requirement or spec: <!-- docs/60-specs/... or issue -->
- ADR (if a decision changes): <!-- docs/90-decisions/ADR-... -->
- Risk class: Standard / High / Edge

## Test evidence

<!-- Paste the command output or CI links: unit, integration, E2E, axe, Lighthouse, redirect map. -->

## Definition of Done

- [ ] Code, tests and docs updated together (`pnpm docs:check` passes)
- [ ] Lint, typecheck, unit and integration tests pass
- [ ] E2E, accessibility and performance budgets pass (if UI changed)
- [ ] Schema changes are expand-only and N-1 compatible (Flyway or Directus snapshot)
- [ ] No secrets, no PII in logs
- [ ] Redirect map and SEO checks pass (if URLs changed)
- [ ] Rollback is described (or "none needed")
- [ ] Touches the edge or infrastructure: contract suite plan and provider notice included
