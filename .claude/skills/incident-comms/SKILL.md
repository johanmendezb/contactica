---
name: incident-comms
description: Use during or after a P0 incident to draft status updates, a timeline summary or a postmortem. Drafts only; a human sends.
---

# Incident communications

## Procedure
1. Read docs/70-operations/runbooks/p0-incident-runbook.md and, for postmortems, docs/00-meta/templates/postmortem.md and docs/70-operations/runbooks/postmortem-p0-example.md.
2. Update (every 15 minutes): current status, customer impact, what we know, what we do not know yet, next action and time of the next update. Mark facts confirmed, suspected or unknown.
3. Use only the timeline and redacted telemetry given. No root cause before confirmation, no blame, no ETA the team has not committed to.
4. List claims the Lead must verify before sending.
5. Postmortem: blameless, timeline, impact, detection, contributing factors, actions with owner and date.

## Gate
A human reads, edits and sends (human-approval-policy). `pnpm docs:check` if a postmortem file is saved.

## Never
Send or post anything; include personal data, secrets or raw logs; promise a fix time; contact the provider or the client directly.
