# Contactica Web Platform Modernization

A proposal to modernize a financial-services client's main portal and microsites, today on monolithic
WordPress hosted on Azure by an external infrastructure provider. The target is a Next.js frontend with a
Directus CMS on PostgreSQL, served through Azure Front Door and WAF, with GitHub Actions producing a
versioned delivery package that the provider applies. The client is never named in this repo.

## Three pillars

- **A:** migration architecture, CMS data model and SEO.
- **B:** CI/CD and quality when a provider controls production.
- **C:** P0 incident response, team distribution (1 Mid, 1 Junior, lead) and AI agents.

## Repo map

| Path | Content | State |
| --- | --- | --- |
| `docs/` | Knowledge base: product, architecture, data, operations, ADRs, state | in progress |
| `apps/web` | Next.js frontend | planned |
| `apps/cms` | Directus schema snapshot, bootstrap and seed scripts | done (local stack) |
| `db/leads` | Flyway migrations for the lead database | done |
| `infra/` | Kubernetes manifests and Bicep skeleton | planned |
| `.github/workflows` | CI pipelines | planned |
| `presentation/` | Deck, speaker notes, demo script | planned |
| `scripts/` | `docs-check.mjs` documentation validator | done |

## How to start

Read [docs/README.md](docs/README.md), then [docs/state/START.md](docs/state/START.md). Run
`pnpm docs:check` to validate the docs (Node 20+, no dependencies) and `pnpm docs:index` to
regenerate the index.

## Status

Phase: analysis and planning
