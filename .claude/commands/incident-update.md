---
description: Draft the next 15-minute P0 status update from the incident timeline (a human sends it)
argument-hint: <path to incident timeline file or pasted facts>
allowed-tools: Read, Grep, Glob, Write
---
Draft the incident update from: $ARGUMENTS

1. Load the `incident-comms` skill and read docs/70-operations/runbooks/p0-incident-runbook.md.
2. Use only facts present in the timeline. Mark each statement as confirmed, suspected or unknown. No root cause claims before confirmation, no blame, no secrets, no personal data.
3. Output the draft update plus a list of claims the Lead must verify before sending.
4. Never send anything. Never contact the provider or the client. Read-only telemetry only.

End with one line: `VEREDICTO: draft-ready-for-human | needs-facts`.
