---
id: DOM-business-rules
type: domain
title: "Business rules"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md]
verified_at: n/a
updated: 2026-12-08
related: [DOM-content-domain, DOM-lead-lifecycle, DATA-content-model]
---

# Business rules

Each rule is a **Decision** unless marked. Enforcement says where the rule is checked.

| ID | Rule | Enforcement |
| --- | --- | --- |
| BR-01 | Legal copy is versioned. A `disclaimers` row has a `version`; a published version is never edited, a change creates a new version. A product references a specific disclaimer version, and a Legal reviewer must approve before the Publisher can publish a product or disclaimer. | Directus permissions and a validation flow; CI schema check. |
| BR-02 | Consent texts are versioned and immutable once published. A form references one `consent_text_version`; every lead stores that version and the consent timestamp. A changed wording is a new version. | Directus permission (no update after published) plus a database check in the leads DB. |
| BR-03 | Products have effective dates. `effective_from` is required to publish; `effective_to` is optional. The site hides products outside their window; a product past `effective_to` is shown only if archived content is explicitly requested. | Next.js data layer filter; content check in CI. |
| BR-04 | A slug is unique per site and locale, per collection that is routable. The final URL path is unique per site across collections (a page and an article cannot claim the same path). | Unique index `(site, locale, slug)`; path collision check in the build. |
| BR-05 | Redirects: the CI redirect map in git is the source of truth for migration redirects (`source = migration`, read only in the CMS). Editors may add `source = editor` redirects. Build merges both; a path in the migration map wins on conflict, and chains and loops fail the build. Redirects are kept at least 12 months (**Verified**: external verification Q23). Archiving a routable item needs a redirect or a recorded 410. | CI redirect tests; Directus permissions. |
| BR-06 | Form field types come from an allowlist: `text`, `email`, `phone`, `number`, `date`, `select`, `radio`, `checkbox`, `textarea`, `consent`. Anything else is rejected at save. Validation is declarative JSON; the server builds its schema from the definition. | Directus field enum; server-side validation. |
| BR-07 | No scripts in CMS content. Rich text is sanitized to an allowlist of tags; no `script`, `iframe`, inline event handlers or arbitrary embeds. Tags and pixels are not content: they are configured in code behind consent. | Sanitizer on render; CI content scan. |
| BR-08 | No lead is acknowledged before commit, and each submission has a unique idempotency key (see [lead lifecycle](lead-lifecycle.md)). | Application code and unique constraint. |
| BR-09 | Publishing requires complete SEO metadata (title, description, canonical resolved) for routable items. | Directus validation flow; CI SEO check. |
| BR-10 | Lead data minimization: store only fields the CRM needs. **Assumption**: retention of 24 months for delivered leads and 90 days for dead letters after resolution, to be set with the client's legal team. | Form definition review; purge job. |
