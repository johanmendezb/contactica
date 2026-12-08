---
id: DATA-content-model
type: data
title: "Content model (Directus collections)"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [DOM-content-domain, DOM-business-rules, DATA-erd, DATA-schema-ownership]
---

# Content model (Directus collections)

Design constraint: Directus Core caps collections at 25 (**Verified**: external verification Q2). Whether system collections (`directus_*`) count toward the cap is **Assumption** (we treat them as not counted; confirm in the first spike). The custom model below uses 24, leaving one spare. Common fields on every routable collection are listed once.

## Collection count

| # | Collection | Group | Kind |
| --- | --- | --- | --- |
| 1 | sites | Core | entity |
| 2 | site_settings | Core | entity (one row per site) |
| 3 | pages | Pages | entity |
| 4 | pages_blocks | Pages | M2A junction |
| 5 | block_hero | Blocks | block |
| 6 | block_rich_text | Blocks | block |
| 7 | block_cta | Blocks | block |
| 8 | block_card_grid | Blocks | block |
| 9 | block_faq | Blocks | block |
| 10 | block_product_highlight | Blocks | block |
| 11 | block_form | Blocks | block |
| 12 | financial_products | Products | entity |
| 13 | product_categories | Products | entity |
| 14 | disclaimers | Products | entity (versioned legal copy) |
| 15 | financial_products_disclaimers | Products | M2M junction |
| 16 | articles | Editorial | entity |
| 17 | article_categories | Editorial | entity |
| 18 | authors | Editorial | entity |
| 19 | forms | Forms | entity |
| 20 | form_fields | Forms | entity |
| 21 | consent_texts | Forms | entity (immutable once published) |
| 22 | seo_metadata | Shared | entity (reusable) |
| 23 | navigation | Shared | entity (items as JSON tree) |
| 24 | redirects | Shared | entity |
| | **Total** | | **24 of 25** |

`directus_files` (media), `directus_users`, `directus_roles`, `directus_policies` and `directus_flows` are system collections, not in the count.

### Decisions that save collections

| Question | Decision | Why | Cost |
| --- | --- | --- | --- |
| Article tags | JSON array of strings on `articles.tags` | A tags collection plus junction costs 2 of 25; tags here are free labels with no landing page. | No tag pages or rename-once; revisit if tag pages become a requirement. |
| Article categories | M2O to `article_categories` | Categories drive listings and URLs, so they need identity. Costs 1. | |
| Navigation items | JSON tree in `navigation.items` (label, path or page id, children) | A child collection with self-reference costs 1 and makes ordering and nesting painful in the editor. Trees are small (tens of items). | No referential integrity to pages; a build check resolves each link. |
| Card grid and FAQ entries | JSON repeater inside the block | Child collections would cost 2. Entries are never queried alone. | Validated by JSON schema in the data layer. |
| Settings | `site_settings` one row per site, not a singleton | Singletons are one per instance; we need one per site. Costs 1 collection, saves redesign when a microsite arrives. | |
| Disclaimers | Own collection with M2M to products | One legal text is reused across products and must be versioned independently (BR-01). Costs 2. | |

If the cap becomes tight: merge `block_hero` into `block_cta` (variant field), fold `article_categories` into `product_categories` with a `kind` field, and fold `site_settings` into `sites`.

## Common fields (every routable collection)

`id` (uuid, pk), `status` (enum: draft, in_review, published, archived, required, default draft), `publish_at` (datetime, null), `site` (M2O sites, required), `locale` (string, default site locale), `slug` (string, required), `seo` (M2O seo_metadata), `date_created`, `date_updated`, `user_created`, `user_updated` (Directus system fields), `source_id` (string, null, WordPress origin id used for idempotent migration load, see [content migration](content-migration.md)). Unique index: `(site, locale, slug)`.

## Collections

Type column: s string, t text, rt rich text (sanitized), i integer, b boolean, dt datetime, d date, j json, u uuid.

### sites
| Field | Type | Req | Notes |
| --- | --- | --- | --- |
| key | s | yes | Stable key, unique (`portal`, `micro-x`). |
| name | s | yes | |
| hostname | s | yes | Public host; used by the edge routing. |
| default_locale | s | yes | |
| status | enum | yes | active, inactive. |

### site_settings (O2O with sites)
| Field | Type | Req | Notes |
| --- | --- | --- | --- |
| site | M2O sites | yes | Unique, one row per site. |
| brand_name | s | yes | |
| default_seo | M2O seo_metadata | no | Fallback. |
| logo | M2O directus_files | no | |
| contact_fallback | j | no | Phone and WhatsApp shown by the static fallback. |
| consent_config | j | no | Which tag categories exist; scripts live in code (BR-07). |

### pages
Common fields plus: `title` (s, req), `blocks` (M2A via `pages_blocks`, ordered), `parent` (M2O pages, no, for breadcrumbs), `path` (s, computed, unique per site).

### pages_blocks (junction)
`id`, `pages_id` (M2O pages), `collection` (s, block collection name), `item` (any, M2A target id), `sort` (i).

### Blocks (each has `id`, `internal_label` s)
| Collection | Fields | Justification |
| --- | --- | --- |
| block_hero | headline s req, subheadline t, image (file), cta_label s, cta_target s | Every landing needs it. |
| block_rich_text | body rt req | The free-text escape hatch, sanitized (BR-07). |
| block_cta | label s req, target s req, variant enum (primary, secondary), supporting_text t | Conversion element reused across pages. |
| block_card_grid | heading s, cards j (title, text, image id, link), columns i | Benefits, steps and feature lists without a child collection. |
| block_faq | heading s, items j (question, answer rt), emit_json_ld b | Feeds FAQPage JSON-LD (see case analysis P8). |
| block_product_highlight | product (M2O financial_products, req), variant enum (card, banner) | Pulls live product data so copy is not duplicated. |
| block_form | form (M2O forms, req), heading s, success_message t | Makes forms placeable by editors. |

### financial_products
Common fields plus:
| Field | Type | Req | Notes |
| --- | --- | --- | --- |
| name | s | yes | |
| category | M2O product_categories | yes | |
| summary | t | yes | Listing text. |
| body | rt | no | Sanitized. |
| eligibility | rt | no | Reviewed by Legal. |
| disclaimers | M2M disclaimers (via junction) | no | Each link pins one disclaimer row, which is a version (BR-01). |
| effective_from | d | yes to publish | BR-03. |
| effective_to | d | no | BR-03. |
| primary_form | M2O forms | no | |
| legal_approved_by | M2O directus_users | no | Set by Legal reviewer. |

### product_categories
`name` s req, `slug` s req, `description` t, `sort` i, `site` M2O sites (null means global).

### disclaimers
| Field | Type | Req | Notes |
| --- | --- | --- | --- |
| code | s | yes | Stable identity across versions, e.g. `risk-warning`. |
| version | i | yes | Unique with `code`. |
| body | rt | yes | |
| status | enum | yes | Common workflow; published rows are read only. |
| effective_from, effective_to | d | yes, no | |

### financial_products_disclaimers (junction)
`id`, `financial_products_id`, `disclaimers_id`, `sort` i.

### articles
Common fields plus: `title` s req, `excerpt` t, `body` rt req, `cover` file, `author` M2O authors, `category` M2O article_categories, `tags` json (array of strings), `published_at` dt.

### article_categories
`name` s req, `slug` s req, `site` M2O sites (null = global).

### authors
`name` s req, `slug` s req, `bio` t, `photo` file, `role_title` s.

### forms
Common fields plus: `key` s req (stable id used by the lead pipeline, unique per site), `name` s req, `fields` O2M form_fields, `consent_text` M2O consent_texts req, `crm_campaign` s (mapping key, no secrets), `success_message` t, `version` i (incremented on published change; stored with each lead as `form_version`).

### form_fields
| Field | Type | Req | Notes |
| --- | --- | --- | --- |
| form | M2O forms | yes | |
| name | s | yes | Machine name, unique per form. |
| label | s | yes | |
| type | enum | yes | Allowlist in BR-06. |
| required | b | yes | |
| validation | j | no | Declarative: min, max, pattern id from a registry, options. No code. |
| options | j | no | For select and radio. |
| crm_field | s | no | Target field in the CRM mapping. |
| sort | i | yes | Order. |

### consent_texts
`code` s req, `version` i req (unique with `code`), `body` rt req, `status` enum, `published_at` dt. After `published`, update is denied by policy (BR-02).

### seo_metadata
`title` s, `description` t, `canonical` s (null = self), `og_image` file, `robots` enum (index_follow, noindex_follow, noindex_nofollow), `json_ld_type` enum (none, WebPage, Article, FAQPage, FinancialProduct, Organization). Used by `pages`, `financial_products`, `articles` and `site_settings` (M2O from each).

### navigation
`site` M2O req, `key` enum (header, footer, breadcrumb_root), `items` json (tree: label, target type and value, children, order). Unique `(site, key)`.

### redirects
| Field | Type | Req | Notes |
| --- | --- | --- | --- |
| site | M2O sites | yes | |
| from_path | s | yes | Normalized, unique per site. |
| to_path | s | yes | Internal path or absolute URL. |
| status_code | enum | yes | 301 or 308. |
| source | enum | yes | `migration` or `editor`. |
| note | s | no | |

Hit counters are off: the edge or logs cover traffic; writing on every hit would add load to the CMS.

## Relation summary

| Type | Relations |
| --- | --- |
| M2O | pages.parent, financial_products.category, financial_products.primary_form, articles.author, articles.category, forms.consent_text, every `site`, every `seo`, block_product_highlight.product, block_form.form |
| O2M | forms to form_fields, sites to most collections |
| M2M | financial_products to disclaimers (junction) |
| M2A | pages.blocks to the seven block collections (junction `pages_blocks`) |

## Implemented in the slice

**Verified** by running it (2026-12-08, Directus 12.7.0, no license key): all 24 collections exist under the names above, created from `apps/cms/schema/snapshot.yaml` on an empty database and seeded by `apps/cms/scripts/seed.mjs`. Differences from this design:

- **Row and field rules are not enforceable without a license.** Directus 12 refuses permission rows with a filter, a field subset, validation or presets unless a license key is present (API error category `custom_permission_rules_enabled`). The slice therefore grants collection-level CRUD only. The consequences: the `web-reader` token can read draft rows (the web app must filter `status = published` unless it is in draft mode); the Editor cannot be technically stopped from setting `published`; consent texts are not read only after publish at the API level. `apps/cms/scripts/bootstrap.mjs` tries the full rule set first and falls back with a warning, so a licensed instance gets the real rules with no code change. This adds weight to the license decision in [external verification](../40-architecture/external-verification.md).
- No composite unique index `(site, locale, slug)` or `(code, version)`: the fields API supports single-field unique only.
- `pages.path` is a plain string set by the seed, not computed.
- Details and the revalidation Flow are in `apps/cms/README.md`.
