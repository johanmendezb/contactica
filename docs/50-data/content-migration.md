---
id: DATA-content-migration
type: data
title: "Content migration from WordPress"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md]
verified_at: n/a
updated: 2026-12-08
related: [DATA-content-model, DOM-business-rules, DATA-schema-ownership]
---

# Content migration from WordPress

Goal: move reusable business content from WordPress into the Directus model, per route slice, repeatably and measurably, without losing SEO. We have no direct server access (**Case fact**), so extraction uses what the provider exposes: the WordPress REST API or a WXR export file the provider hands over (**Assumption**: one of the two is available; a crawl of public HTML is the fallback).

```mermaid
flowchart LR
    X[Extract] --> T[Transform] --> L[Load via Directus API] --> R[Reconcile] --> H[Human sampling] --> S[Slice sign-off]
    R -->|gaps| T
```

## Extract

- Sources: WP REST API (`posts`, `pages`, `media`, `categories`, `users`) or WXR export; plus the URL inventory (crawl, sitemaps, Search Console, analytics top pages).
- Output: raw JSON snapshots stored outside git (they may hold personal data of authors) with a checksum; the extraction is not repeated unless the source changed.

## Transform

| Source | Target | Notes |
| --- | --- | --- |
| Gutenberg block HTML and shortcodes | `pages_blocks` plus block rows | A mapping table converts known blocks (paragraph, heading, image, button, FAQ plugin markup) to our seven blocks. Unknown markup falls into `block_rich_text` after sanitizing (BR-07) and is listed in a manual review queue. Scripts and iframes are dropped and reported. |
| Media | `directus_files` on Azure Blob | Re-upload, keep alt text and caption; hash dedupe; missing files reported. |
| Internal links | Directus paths | Rewrite absolute and relative WordPress URLs to new paths using the URL map; unresolvable links reported. |
| Authors | `authors` | Mapped by WordPress user id; public bio only. |
| Categories and tags | `article_categories`, `articles.tags` JSON | Category map reviewed by editors; tags copied as strings. |
| Yoast or similar SEO fields | `seo_metadata` | Title, description, canonical, robots. |
| Old URLs | `redirects` (`source = migration`) | Generated into the CI redirect map in git, not typed in the CMS (BR-05). |
| Products | `financial_products` | Not auto-published: they enter as `draft` and go through Legal review (BR-01, BR-03). |

## Load (idempotent)

- Every migrated row stores `source_id` (WordPress id and type) and `site`.
- Load is an upsert keyed on `(site, collection, source_id)`: a re-run updates, never duplicates.
- Uses the Directus API with a migration service token that has write access to the target environment only; agents and the pipeline never receive production credentials (production load is run by the provider with approval).
- Content lands as `draft` or `in_review`; publication follows the editorial workflow.
- Bulk loads fire the publish flow once per item (**Verified**: external verification Q6), so loads run with revalidation flows disabled or batched.

## Reconciliation report

Generated per slice and attached to the delivery package:

| Check | Pass criterion |
| --- | --- |
| Counts per type (pages, posts, products, media, authors, categories) | Source count equals loaded plus explained exclusions. |
| URL parity | Every inventoried URL returns 200 or a single 301/308 to a live target; no chains, no 404. |
| Missing media | Zero unresolved references, or listed with owner. |
| Broken internal links | Zero in migrated content. |
| Metadata | Every routable item has title, description and canonical. |
| Unmapped markup | List of items that fell back to rich text. |

## Human sampling

Editors review a sample per type (**Assumption**: 10 percent, at least 10 items, and every product and every page above an agreed traffic rank) comparing source and Directus preview. Legal reviews all products and disclaimers. Defects feed back into the mapping, then the slice is re-run.

## Re-runnable per slice

A slice is a set of routes (for example `/blog`). Re-running a slice reapplies extract, transform and load for only those items. Cutover is a route flip at the edge, reversible by flipping back; the old WordPress content stays untouched until the slice is stable.
