---
description: Assemble a blameless postmortem draft from the incident timeline using the postmortem template
argument-hint: <incident id or timeline path>
allowed-tools: Read, Grep, Glob, Write, Edit
---
Draft the postmortem for: $ARGUMENTS

1. Load the `incident-comms` and `adr-writer` skills. Read docs/00-meta/templates/postmortem.md and docs/70-operations/runbooks/postmortem-p0-example.md.
2. Build the timeline, impact, detection, contributing factors, what went well, actions with owners and dates. Blameless wording; every fact labelled Case fact, Verified or Assumption.
3. Save to docs/70-operations/runbooks/ with valid frontmatter; run `pnpm docs:check`.
4. The Lead and the team own the analysis; the draft is input, not a conclusion.

End with one line: `VEREDICTO: draft-ready-for-human | needs-facts`.
