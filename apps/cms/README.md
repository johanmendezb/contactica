# apps/cms: Directus configuration

Directus is run from the official pinned image (`directus/directus:12.7.0` in `docker-compose.yml`). There is
**no Directus source code in this repo**: only the configuration that makes an empty Directus into our CMS.

| Path | What it is | Owner of truth |
| --- | --- | --- |
| `schema/snapshot.yaml` | Data model (collections, fields, relations), produced by `directus schema snapshot` | git |
| `scripts/apply-schema.mjs` | `POST /schema/diff` then `/schema/apply` from the snapshot; empty diff means nothing to do | |
| `scripts/bootstrap.mjs` | Policies, roles, permissions, `web-reader` token user, revalidation Flow (not in the snapshot) | git |
| `scripts/seed.mjs` | Local and CI content in Spanish, idempotent by natural key (slug, key, code+version) | git (dev only) |
| `scripts/build-model.mjs` | One-off authoring tool that created the 24 collections through the REST API | the snapshot, afterwards |
| `scripts/snapshot.mjs` | Regenerates `schema/snapshot.yaml` from the running container | |

Why no source: schema ownership is split by tool ([schema ownership](../../docs/50-data/schema-ownership.md)).
Directus owns the content database; we version only what we change.

## Commands (repo root)

```
pnpm stack:up        # postgres, redis, directus
pnpm db:migrate      # Flyway for the leads database
pnpm cms:apply       # schema apply + bootstrap (roles, permissions, flow, web token)
pnpm cms:seed        # Spanish seed content
pnpm cms:snapshot    # after changing the model: rewrite schema/snapshot.yaml
```

## Static token for the web app

`bootstrap.mjs` creates the service user `web-reader@example.com` with role `web-reader` (read only, published
content) and sets its static token from `DIRECTUS_TOKEN` in `.env`. The web app sends it as `Authorization: Bearer`.
Locally the value is a placeholder from `.env.example`; in staging and production the provider injects a random
value from its secret store and runs bootstrap with the same variable. Public (anonymous) has no permissions.

## Revalidation Flow

One Flow (the free Core tier allows 5): on `items.create` and `items.update` of `pages`, `financial_products` and
`articles` it POSTs `{"tag": "<collection>"}` to `${WEB_URL}/api/revalidate` with header `x-revalidate-secret`.
Known limit: edits to block items alone do not fire it (the page row is unchanged); editors save the page too,
or a later release widens the trigger.

## Implemented in the slice (simplifications)

All 24 collections of [the content model](../../docs/50-data/content-model.md) exist, with the names unchanged
(24 of the 25 allowed by the free Core tier). Differences:

- No composite unique index `(site, locale, slug)`: the Directus fields API only supports single-field unique.
  Uniqueness is checked by the web build and the seed looks up by `(slug, site)`.
- `pages.path` is a plain string set by the seed, not a computed field.
- `disclaimers (code, version)` and `consent_texts (code, version)` are not unique-constrained for the same reason.
- Publish gating by `effective_from` (BR-03) and the "published rows are read only" rules are enforced for
  `consent_texts` and `disclaimers` by permissions (`status != published` on update), not by a database trigger.
- Roles are policy-per-role with the permissions in `bootstrap.mjs`; field-level restrictions are limited to the
  Legal reviewer on `financial_products`.
- Directus Environment Sync is not used; snapshot plus bootstrap, as decided in schema ownership.
