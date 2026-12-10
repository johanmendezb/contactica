---
id: QA-testing-strategy
type: quality
title: "Testing strategy"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md]
verified_at: n/a
updated: 2026-12-08
related: [QA-budgets, QA-dod, OPS-ci-cd, OPS-edge-change-governance, ADR-0008-ci-github-actions-delivery-package]
---

# Testing strategy

Decision: many fast tests at the bottom, a small number of high-value journeys at the top, and contract tests at every boundary we do not own (Directus schema, CRM, edge). Case fact: heavy regression and slow changes are the pain; we cannot test on the provider's servers, so evidence must be produced before handoff. Gates and tools are listed in the [pipeline gate table](../70-operations/ci-cd-pipeline.md).

## Pyramid

```mermaid
flowchart TB
  E[Edge contract and synthetic<br/>few, run after any edge change and on a schedule]
  J[E2E critical journeys, Playwright<br/>about 10 to 15]
  I[Integration: Postgres, Directus, Flyway, CRM stub<br/>dozens]
  U[Unit tests, Vitest<br/>hundreds, fast]
  E --- J --- I --- U
```

| Level | What it covers in this system | Runs | Speed target |
| --- | --- | --- | --- |
| Unit | Form validation schema generated from a definition, outbox state transitions, backoff and jitter calculation, redirect-map parser, slug and URL rules, metadata and JSON-LD builders, block rendering logic | Every PR | Under 2 minutes total |
| Integration | Directus schema apply and drift check on an ephemeral Postgres; Flyway `migrate` then `validate`; route handler writes submission plus outbox row in one transaction; worker claims rows with `SKIP LOCKED` with two workers; CRM adapter against a stub; Redis cache handler with two web instances | Every PR | Under 8 minutes |
| E2E | Critical journeys through a browser against the built image | Every PR (`@critical` subset) and full set on main and staging | Under 10 minutes |
| Accessibility | axe on key pages and every block type | Every PR | Part of E2E |
| Performance | Lighthouse CI budgets by page type | Every PR | See [budgets](performance-and-seo-budgets.md) |
| SEO | Redirect map, canonical, sitemap, noindex on non-prod, JSON-LD | Every PR | Under 3 minutes |
| Smoke | Package `smoke/` against green and production | Each release | Under 2 minutes |
| Edge contract and synthetic | See [edge governance](../70-operations/edge-change-governance.md) | After any edge change, every 5 minutes externally | Under 3 minutes |

## Critical journeys

These are the journeys that, if broken, cost revenue or ranking. `@critical` marks the subset run on every PR.

| # | Journey | Why |
| --- | --- | --- |
| 1 | Home loads, primary navigation works | Entry point |
| 2 | Product page renders from Directus content, call to action visible | Revenue pages |
| 3 | Lead form: fill, consent, submit, accepted response | The revenue path |
| 4 | Lead form: validation errors, bot protection and rate limit behave | Quality and abuse |
| 5 | Lead delivery: outbox row, worker delivers to CRM stub, retry on failure, dead letter after N attempts | Durability |
| 6 | Article page and listing, pagination | Content and SEO |
| 7 | Legacy URL redirects (sample from the map) land on the right target in one hop | SEO equity |
| 8 | Sitemap and robots respond as expected | SEO |
| 9 | Publish in Directus triggers revalidation, the page updates | Editorial speed |
| 10 | Draft mode preview for editors only | Editorial safety |
| 11 | Consent banner: denied consent prevents marketing tags | Compliance and performance |
| 12 | Search or simulator (only if built) | Request-dependent page |
| 13 | Static fallback page contains the phone and WhatsApp contact | Last resort path |

## Who owns what

Decision: every engineer writes unit tests for their own code (Definition of Done). The other layers have one owner each; the full ownership model is in [Team ownership](../30-team-and-ai/team-ownership.md).

| Owner | Tests owned |
| --- | --- |
| Every engineer | Unit tests for their own code |
| Mid | Integration tests (Directus data layer, leads route against a real database, worker against a mock CRM); E2E critical journeys suite (Playwright: page render, form submit, redirects); regression suite per migration slice (URL parity, rendered HTML and metadata diff, old versus new) |
| Junior | Unit tests of the block component library; accessibility checks (axe in CI plus a manual keyboard pass); SEO regression checks (metadata, canonical, JSON-LD, redirect map); fixtures and seed data; paired with the Mid on E2E |
| Lead | Test strategy and CI gates; contract tests (CRM adapter, edge contract suite with the provider); release verification |

## Test data

| Rule | Detail |
| --- | --- |
| Synthetic only | Fixtures and generators; no production data in any test (see [environments](../70-operations/environments.md)) |
| Seed | A versioned Directus seed (collections plus sample content) and a lead generator |
| Determinism | Fixed clocks and seeds; no dependency on external sites |
| Test leads | Always flagged `is_test = true`, with a recognizable identity, excluded from business metrics |
| Clean up | Ephemeral databases per run; staging test leads purged on a schedule |

## Contract tests

### Directus schema

| Check | Detail |
| --- | --- |
| Apply | The snapshot applies cleanly to an empty ephemeral Directus, with the pinned version |
| Drift | After apply, a diff against the snapshot is empty. A PR that changes collections without updating the snapshot fails |
| Bootstrap | The bootstrap script is idempotent (run twice, same result) and creates roles, policies and flows |
| Consumer contract | Typed content queries used by the frontend are validated against the snapshot; a removed or renamed field fails the build |
| Limits | The model stays within the Directus Core limits used for the demo (under 25 collections), a design constraint (Verified: external verification Q2) |

### CRM adapter

| Check | Detail |
| --- | --- |
| Contract | A written contract (fields, mapping per campaign, idempotency key as external id, error codes) with recorded examples; the adapter is tested against a stub that mirrors it |
| Idempotency | Retry after a simulated timeout produces one CRM record (Assumption: the CRM supports upsert by external id; otherwise dedupe lookup) |
| Failure modes | Timeout, 429, 5xx, 4xx validation error: each maps to retry, backoff or dead letter as designed |
| Drift | A scheduled job runs the contract against the CRM sandbox, if one exists, and alerts on change |

### Flyway and database

Forward-only. CI applies all migrations to an empty database and then upgrades from the previous release's schema to the new one, with N-1 application tests running against the expanded schema.
