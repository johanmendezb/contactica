---
id: META-frontmatter
type: meta
title: "Frontmatter schema"
status: current
confidence: proposed
sources: [scripts/docs-check.mjs]
verified_at: n/a
updated: 2026-12-07
related: [META-conventions, META-maintenance]
---

# Frontmatter schema

Every markdown file under `docs/` starts with a YAML block between two `---` lines. One field per line;
lists are inline (`[a, b]`). The validator `scripts/docs-check.mjs` implements this schema; if they
disagree, fix one of them in the same change.

| Field | Meaning | Allowed values |
| --- | --- | --- |
| `id` | Unique, stable identifier. Prefixes: META, PROD, DOM, TEAM, ARCH, DATA, SPEC, OPS, QA, STATE; ADRs use `ADR-NNNN-slug`. | free, unique |
| `type` | Kind of document. | `meta`, `product`, `domain`, `team`, `architecture`, `data`, `spec`, `operations`, `quality`, `decision`, `state`, `research` |
| `title` | Human title in English. Quote it if it contains a colon. | free |
| `status` | Lifecycle. | `draft`, `current`, `superseded` |
| `confidence` | How well the content is grounded. | `verified-source` (checked against an external source), `verified-code` (checked against code), `proposed` (our design), `assumption` (to validate) |
| `sources` | Repo paths or URLs the content rests on. | list, may be empty |
| `verified_at` | Short git SHA when verified against code, or `n/a`. | SHA or `n/a` |
| `updated` | Last meaningful edit. | `YYYY-MM-DD` |
| `related` | Ids of related documents. Unknown ids produce a warning, not an error. | list of ids |

## Example

```yaml
id: ARCH-target-architecture
type: architecture
title: "Target architecture"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md]
verified_at: n/a
updated: 2026-12-07
related: [ADR-0001-knowledge-architecture]
```
