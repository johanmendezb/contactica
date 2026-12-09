---
name: seo-guard
description: Use when a change can affect URLs, metadata, sitemap, canonical, robots, structured data or the legacy redirect map (any page, route or migration slice).
---

# SEO guard

## Procedure
1. Read docs/80-quality/performance-and-seo-budgets.md and the edge/redirect sections of docs/40-architecture.
2. For every new or changed page: title, meta description, canonical, Open Graph, sitemap entry, JSON-LD where the type calls for it, `noindex` on non-production.
3. If a URL changed or a legacy URL moves: update the redirect map in git, then run `node scripts/check-redirect-map.mjs` (every legacy URL returns 200 or one 301/308; no chains; no 404).
4. Compare before and after for the slice (crawl or Lighthouse CI output when available) and list lost URLs or metadata.
5. Record findings in the PR; opening issues for lost URLs is allowed, changing the edge is not (edge changes follow docs/70-operations/edge-change-governance.md).

## Gate
`node scripts/check-redirect-map.mjs` (or `pnpm redirects:check`), SEO checks in CI, `pnpm test`.

## Never
Ship a 302 for a permanent move; create redirect chains; remove a URL without a mapped destination; edit edge or WAF config from this skill.
