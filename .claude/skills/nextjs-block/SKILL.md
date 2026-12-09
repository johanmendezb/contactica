---
name: nextjs-block
description: Use when adding or changing a Next.js page, route, or content block in apps/web (App Router, TypeScript, static and ISR rendering).
---

# Next.js block or page

## Procedure
1. Read docs/60-specs/SPEC-web-slice.md, ADR-0007 (rendering) and ADR-0010 (third-party scripts).
2. Place code under apps/web/src following existing patterns; server components by default, client components only for interaction.
3. Data comes from Directus through the existing typed query layer; revalidate with tags, never full rebuilds.
4. New or changed route: load `seo-guard` (metadata, canonical, sitemap, JSON-LD, redirect map) and `a11y-check`.
5. Third-party script: needs owner, purpose, consent category and measured cost (ADR-0010); default is no script.
6. Add a unit test (apps/web/test) and, for a critical journey, an e2e test (apps/web/e2e).

## Gate
`pnpm lint`, `pnpm typecheck`, `pnpm --filter @contactica/web test`, `pnpm e2e` for journeys, `pnpm docs:check` if docs changed.

## Never
Fetch client-side what can be rendered on the server; add a tag or pixel without consent handling; log form input or personal data; hard-code CMS ids or secrets.
