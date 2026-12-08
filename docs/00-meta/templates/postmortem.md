---
id: META-template-postmortem
type: meta
title: "Template: Postmortem (blameless)"
status: current
confidence: proposed
sources: []
verified_at: n/a
updated: 2026-12-07
related: [META-conventions]
---

Copy the block below into a new file. Replace the placeholders.

````markdown
---
id: <PREFIX>-<kebab-slug>
type: operations
title: "<Title>"
status: draft
confidence: proposed
sources: []
verified_at: n/a
updated: YYYY-MM-DD
related: []
---

# Postmortem: <Incident>

## Summary
## Impact
## Timeline (UTC)
## Trigger, contributing factors and root cause
- Trigger: what started it
- Contributing factors: what made it worse or possible
- Root cause: the underlying system weakness
## Detection
## What went well
## What went wrong
## Corrective actions

| Action | Owner | Due date |
| --- | --- | --- |
| <action> | <owner> | YYYY-MM-DD |
````
