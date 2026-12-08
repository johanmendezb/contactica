---
id: OPS-postmortem-example
type: operations
title: "Post-mortem example: provider edge change P0 (illustrative scenario)"
status: draft
confidence: assumption
sources: [docs/10-product/case-analysis.md]
verified_at: n/a
updated: 2026-12-08
related: [OPS-runbook-p0, OPS-edge-change-governance, OPS-observability]
---

# Postmortem: provider edge change breaks the site after first go-live

> **Illustrative scenario.** This is a worked example built on the case wording, not a real incident. Every time, number and name below is invented to show the format. Case fact only: the P0 follows a provider WAF/CDN update about two hours after the first go-live, with the VP Marketing demanding answers and updates every 15 minutes. Everything else is an Assumption.

Blameless: the document names roles and system weaknesses, never individuals. Corrective action dates are relative to the incident day (D).

## Summary

Two hours after the first slice went live, the provider applied a WAF policy update. A managed rule started blocking POST requests to the lead form endpoint and, through a route rule change, some product pages returned errors. Our external checks detected the failure within 4 minutes. The edge change was reverted by redeploying the previous IaC version, and the service was verified as restored 41 minutes after declaration.

## Impact

| Dimension | Assumed value in this example |
| --- | --- |
| Duration of user impact | About 41 minutes from first failure to verified recovery |
| Affected | Lead form submissions (blocked), several product pages (errors) |
| Leads | Submissions that reached our origin: none lost, the outbox absorbed the CRM delay. Submissions blocked at the WAF: never reached us; estimated from WAF logs after the incident |
| SEO | No indexing change expected for 41 minutes of errors; monitored in Search Console for two weeks |
| Business | VP Marketing and direction informed every 15 minutes |

## Timeline (UTC, illustrative)

| Time | Event |
| --- | --- |
| 14:00 | First slice go-live completed and verified by the provider and engineering |
| 16:00 | Provider applies a WAF/CDN update (not on the joint calendar) |
| 16:03 | External availability tests fail in 3 regions; synthetic test lead fails |
| 16:07 | Engineering lead declares P0, opens the bridge, names roles, asks the provider to freeze edge changes |
| 16:12 | Provider confirms a change at 16:00; scope narrowed to edge by the decision tree |
| 16:14 | Rollback requested: redeploy the previous known-good edge IaC version (inside the minute-15 limit) |
| 16:15 | Update 1 sent to stakeholders: facts, unknowns, next update time |
| 16:30 | Update 2: rollback applied by the provider, propagation in progress (up to about 20 minutes) |
| 16:34 | First regions recover |
| 16:41 | Contract suite passes from outside; test lead delivered end to end |
| 16:48 | Declared restored; observation continues; recovery message sent |
| 17:30 | Incident closed; post-mortem booked |

## Trigger, contributing factors and root cause

- **Trigger:** a provider WAF policy and route update applied at 16:00 in Prevention mode.
- **Contributing factors:** the change was not on a joint calendar; no edge contract test was run after the change; the rule went straight to Prevention instead of Detection; the change fell in the first hours after go-live with no post-go-live freeze; rollback had to be requested by hand and then waited on propagation.
- **Root cause:** edge changes were not governed as releases. There was no shared contract between provider and engineering for what must keep working after an edge change.

## Detection

Detected by our external availability tests and the synthetic lead, not by the provider and not by users. Time to detect: about 3 minutes (to be compared with the alert thresholds in [observability](../observability.md)).

## What went well

- External checks detected the issue before any stakeholder did.
- Roles were named within 7 minutes; one bridge and one voice to stakeholders.
- Edge rollback requested inside 15 minutes.
- No call claimed an ETA; recovery was declared only after post-propagation verification.
- The outbox protected submissions that reached our origin.

## What went wrong

- The provider change was not announced or rehearsed in staging.
- The contract suite was not part of the provider's change procedure.
- We could not quantify blocked leads quickly because WAF logs were not readable by engineering.
- The first stakeholder message went at minute 8 instead of minute 5.

## Corrective actions

| Action | Owner (role) | Due date |
| --- | --- | --- |
| Adopt the edge contract suite as mandatory after any edge change, run by the provider | Eng lead with provider service manager | D + 7 days |
| Put all edge changes on a joint change calendar with 2 working days of notice | Eng lead and provider service manager | D + 7 days |
| Enforce Detection before Prevention for WAF rule changes | Provider | D + 14 days |
| Grant engineering read-only access to WAF logs in the shared workspace | Provider | D + 14 days |
| Apply the post-go-live change freeze to edge and slice changes | Eng lead, client sponsor | D + 7 days |
| Tag edge IaC versions `known-good` and document the rollback command | Provider | D + 10 days |
| Rehearse the P0 runbook as a tabletop exercise with the provider | Eng lead | D + 30 days |
| Add the first message deadline (minute 5) and a pre-filled template to the Comms Owner checklist | Mid | D + 5 days |
| Measure leads blocked at the WAF for the window and report to the client | Mid | D + 5 days |
