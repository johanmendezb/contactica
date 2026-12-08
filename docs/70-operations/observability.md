---
id: OPS-observability
type: operations
title: "Observability without server access"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [OPS-runbook-p0, OPS-edge-change-governance, OPS-release-process, OPS-raci, ARCH-availability]
---

# Observability without server access

Case fact: our team has no direct server or real-time log access. Decision (P13): we instrument the application ourselves, ask for read-only access to the platform telemetry, and run our own external probes, so we can detect and scope an incident without waiting for the provider. Numbers in this document are proposals to calibrate after a baseline; the client has given no SLOs.

## What we can see

| Source | How | Access | What it answers |
| --- | --- | --- | --- |
| Application telemetry | OpenTelemetry in web and lead-worker exported to Azure Application Insights (Node.js package choice recorded in an ADR before instrumenting; External verification Q21) | Read-only for engineering: Monitoring Reader and Log Analytics Reader on the Application Insights resource and workspace (Verified: Q21, 2026-12-07; the provider must grant them: Assumption) | Is the app slow or failing, and where |
| External availability tests | Application Insights standard availability tests from several regions (up to 16 locations; at least five recommended; default every 5 minutes; Verified: Q21) plus an independent external monitor we own | Ours | Is the site reachable through the real edge, from outside |
| Synthetic lead submission | A scheduled test lead through the real edge and form, flagged `is_test`, checked end to end | Ours | Does the lead path work through the WAF, the app, the database and the CRM |
| WAF and Front Door diagnostic logs | Exported to a shared Log Analytics workspace | Read-only (provider grants) | Is the WAF blocking legitimate traffic |
| Field Core Web Vitals | Real-user measurement plus Search Console | Search Console access (Assumption 22) | Are users getting good LCP, INP, CLS |

## Correlation and privacy

| Rule | Detail |
| --- | --- |
| Correlation id | Generated at the edge or first hop, propagated as `traceparent` and a request id header, written to every log line, returned in the response header, and stored with each lead submission and delivery attempt |
| Structured logs | JSON, one event per line, levels used consistently |
| No PII in logs or telemetry | No names, emails, phones or free text from forms. Log the submission id and the correlation id only. Redaction runs before export; a test asserts that a known fake email never appears in logs |
| Retention | Set with the provider and the client security team (Assumption) |
| Test traffic | Marked so it is excluded from business metrics and from the lead acceptance rate |

## Dashboards

Golden signals (latency, traffic, errors, saturation) per workload: web, cms, lead-worker. Plus the lead pipeline and the edge.

| Dashboard | Panels |
| --- | --- |
| Web | Request rate, p50/p95/p99 latency, 5xx rate, 4xx rate, pod restarts, CPU and memory, ISR revalidation errors, cache hit ratio |
| CMS (Directus) | Request rate and latency, errors, `/server/ping` status, publish webhook failures. Outage affects editing, not the public site (position P7) |
| Lead worker | Outbox depth, claim rate, delivery attempts per minute, retry count, CRM latency and error rate |
| Lead pipeline | Submission acceptance rate, outbox age (oldest pending row), dead letters, CRM delivery latency p95, time from submission to delivered |
| Edge | Availability from each region, Front Door 4xx and 5xx, origin health per origin group, WAF blocked requests by rule, test lead result |
| Experience | LCP, INP, CLS at p75 by page type and device, JS errors, third-party script load time (see [budgets](../80-quality/performance-and-seo-budgets.md)) |

## Alerts (proposals)

Thresholds are starting points and are tuned against the baseline measured in week 1. Severities map to the [P0 runbook](runbooks/p0-incident-runbook.md).

| Alert | Proposed condition | Severity | Notifies |
| --- | --- | --- | --- |
| Site down from outside | Availability test fails in 2 or more regions for 2 consecutive runs | P0 (declare) | Eng lead, provider on-call |
| Critical route not 200 | Contract check fails on a critical route | P0 (declare) | Eng lead, provider on-call |
| Test lead fails through the edge | Synthetic lead fails twice in a row | P0 (declare) | Eng lead, provider on-call |
| 5xx rate | Over 2 percent for 5 minutes (web) | P1 | Eng lead, Mid |
| Latency | p95 above twice the baseline for 10 minutes | P2 | Mid |
| Outbox age | Oldest pending row older than 10 minutes | P1 | Eng lead |
| Dead letters | Any new dead letter | P1 (review within one working day if isolated) | Eng lead, Mid |
| CRM delivery errors | Error rate above 20 percent for 10 minutes | P1 | Eng lead |
| Lead acceptance rate | Drops below 90 percent of the same hour last week (excluding tests) | P1 | Eng lead |
| WAF block spike | Blocks on legitimate paths rise sharply after a change | P1, P0 if tied to the lead form | Eng lead, provider |
| CWV regression | p75 LCP above 2.5 s or INP above 200 ms for a page type, for a day | P2 | Mid |

## Minimum observability as a contractual ask to the provider

Case fact: no server or real-time log access. The following is the minimum we ask the provider to guarantee. Without it, we reduce to external checks only (risk noted in the case analysis).

| Ask | Detail |
| --- | --- |
| Read-only roles | Monitoring Reader and Log Analytics Reader on the Application Insights resource and the workspace |
| WAF and Front Door logs | Diagnostic logs exported to a workspace we can read |
| Platform events | A feed or calendar of provider changes (edge, cluster, database) |
| Alert routing | Our external alerts also page the provider on-call; platform alerts reach us |
| Named on-call | A reachable provider contact at any hour for P0 and P1 |
| Metrics retention | At least 30 days of metrics and logs (proposal) |
