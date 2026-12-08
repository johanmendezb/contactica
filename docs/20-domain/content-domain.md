---
id: DOM-content-domain
type: domain
title: "Content domain"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [DOM-business-rules, DOM-lead-lifecycle, DATA-content-model, DATA-erd, ADR-0005-schema-ownership]
---

# Content domain

The business concepts the CMS models. We model reusable business content, not the WordPress theme: a page is an ordered list of typed blocks, a product is a governed legal object, a form is configuration. Table-level detail lives in [content model](../50-data/content-model.md).

## Entities and business meaning

| Entity | Business meaning | Why it exists |
| --- | --- | --- |
| Site | One public property: the main portal or a microsite. | **Case fact**: portal plus several microsites. **Decision**: multi-site from day one; every routable item belongs to a site. |
| Site settings | Per-site brand, default SEO, analytics consent configuration, contact fallback. | **Decision**: one row per site (not a singleton), so a new microsite is data, not a deploy. |
| Page | A routable, block-composed page (home, landing, institutional). | Editors build pages from approved blocks without a developer. |
| Block | A typed, reusable section: hero, rich text, CTA, card grid, FAQ, product highlight, form. | Keeps layout governed; no free HTML or scripts (BR-07). |
| Financial product | A product with eligibility, legal copy and effective dates. | The regulated core of the portal. Legal review applies. |
| Product category | Grouping of products (for navigation and listings). | |
| Disclaimer | Versioned legal copy attached to products. | Legal text must be traceable by version and date (BR-01). |
| Article | Editorial content with author, category and tags. | Replaces the WordPress blog. |
| Author | Public byline for articles. | Needed for Article JSON-LD and author pages. |
| Form and form field | A lead form defined as content: fields from an allowlist, validation, order, consent text version. | **Case fact**: new CRM forms are slow today. **Decision**: forms ship as content, validated by code. |
| Consent text | Versioned, immutable wording the visitor agrees to. | Proof of what was accepted (BR-02). |
| SEO metadata | Reusable title, description, canonical, OG image, robots, JSON-LD type. | One shape for every routable item. |
| Navigation | Header, footer and breadcrumb trees per site. | |
| Redirect | A path-to-path rule per site, from migration or from editors. | **Case fact**: SEO ranking is a pain point; URLs must survive migration. |
| Media | Files in `directus_files`, stored on Azure Blob (**Verified**: external verification Q8, `azure` storage driver exists; container variable names not confirmed). | |

## Multi-site

- Every routable item (`pages`, `financial_products`, `articles`, `navigation`, `redirects`, `forms`) carries a `site` M2O.
- A slug is unique per site and locale (BR-04). Locale starts as a single value per site (**Assumption**: the case states no multi-language requirement); the column exists so a second locale needs no schema change.
- Shared content (authors, disclaimers, consent texts, product categories) is global and referenced by many sites. **Decision**: sharing legal copy across sites is the point; a site-specific wording is a new version, not a fork.

## Editorial workflow

Statuses: `draft`, `in_review`, `published`, `archived`. `publish_at` schedules a transition to `published` (executed by a Directus scheduled flow, **Assumption** to confirm in the spike; the Core cap is 5 flows, so flows are shared, see [content model](../50-data/content-model.md)). Roles: Editor, Legal reviewer, Publisher, Admin.

```mermaid
stateDiagram-v2
    [*] --> draft: Editor creates
    draft --> in_review: Editor submits
    in_review --> draft: Reviewer or Legal rejects
    in_review --> published: Publisher approves
    in_review --> published: Scheduled at publish_at
    published --> archived: Publisher archives
    published --> draft: Editor opens new revision
    archived --> draft: Publisher restores
    archived --> [*]
```

| Transition | Who | Extra rule |
| --- | --- | --- |
| draft to in_review | Editor | Required fields and SEO must be filled. |
| in_review to published | Publisher | For `financial_products` and `disclaimers`, the Legal reviewer must have approved first (BR-01). |
| published to draft | Editor | Creates a new revision; the published version stays live until the revision is published (uses Directus content versioning, **Verified**: external verification Q5, availability on the chosen tier to confirm). |
| published to archived | Publisher | Archiving a routable item requires a redirect or an explicit 410 decision (BR-05). |

On publish, a Directus flow calls a secret-protected Next.js route handler that revalidates by tag (**Verified**: external verification Q6). The public site never calls Directus on the request path, so a CMS outage blocks editing, not browsing (**Decision**, see case analysis P3 and P7).

## Permissions matrix

C create, R read, U update, P publish (status to published), D delete, - none. Applies to routable content collections.

| Collection group | Editor | Legal reviewer | Publisher | Admin |
| --- | --- | --- | --- | --- |
| pages, blocks, articles, authors | C R U | R | C R U P | all |
| financial_products, disclaimers | C R U (draft only) | R U (legal fields), approve | R P (after legal approval) | all |
| forms, form_fields | C R U (draft only) | R | R P | all |
| consent_texts | C R (draft) | R, approve | P (becomes immutable) | all |
| navigation, redirects (editor source) | C R U | R | C R U P | all |
| redirects (migration source) | R | R | R | none, read only (BR-05) |
| sites, site_settings, roles, flows | R | - | R | all |

**Assumption**: Directus item-level permissions do not cascade through M2A to block collections (**Verified**: external verification Q7, community-reported, low confidence). Mitigation: block collections get the same role policy as `pages`, and the first spike tests it.
