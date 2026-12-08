---
id: META-conventions
type: meta
title: "Documentation conventions"
status: current
confidence: proposed
sources: [AGENTS.md]
verified_at: n/a
updated: 2026-12-07
related: [META-frontmatter, META-maintenance]
---

# Documentation conventions

## Rules

1. **One responsibility per file.** If a file answers two questions, split it and link the halves.
2. **No duplicate sources of truth.** State a fact in one place and link to it from everywhere else.
3. **Label every claim** with one of:
   - **Case fact**: stated in the case text.
   - **Verified**: confirmed from an external source (give URL and date).
   - **Decision**: ours, with the rationale.
   - **Assumption**: to be validated with the client.
4. **Naming.** Files and folders use kebab-case. ADRs are `ADR-NNNN-slug.md`, numbered in order.
5. **Diagrams** are Mermaid code blocks inside markdown, never images.
6. **Links** are relative (`../40-architecture/target-architecture.md`), never absolute URLs to this repo.
7. **Owner and date.** Every doc has an `updated` date; the owner is the person or role named in the doc body when it is not the whole team.
8. **Frontmatter** on every markdown file under `docs/` (see [frontmatter](frontmatter.md)).
9. **Language.** English only. No em dashes.
10. **Client confidentiality.** The client is never named; write "the client".

## state/ versus the numbered folders

| Question | Where it lives |
| --- | --- |
| How does the system work, and why? | numbered folders (stable, reviewed) |
| What is done, what is next, what did we learn this week? | `state/` (session memory, updated every session) |
| What did we decide? | `90-decisions/` as an ADR |

A fact that is stable belongs in a numbered folder; `state/` only points to it.
