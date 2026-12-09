---
description: Turn an accepted plan slice into a feature spec under docs/60-specs/ using the spec template
argument-hint: <feature or slice name>
allowed-tools: Read, Grep, Glob, Write, Edit, Agent
---
Write the spec for: $ARGUMENTS

1. Read docs/00-meta/templates/spec.md, docs/60-specs/README.md, the relevant ADRs, docs/20-domain/ and docs/50-data/ for the entities involved.
2. Launch the `planner` subagent in spec mode for the acceptance criteria and failure modes; the hub writes the file `docs/60-specs/SPEC-<slug>.md` with valid frontmatter (docs/00-meta/frontmatter.md).
3. Every claim labelled Case fact, Verified, Decision or Assumption. No invented client facts.
4. Load the `adr-writer` skill if the spec implies a decision that is not yet recorded.
5. Run `pnpm docs:check`; it must end with 0 errors.

End with one line: `VEREDICTO: spec-ready | problems`.
