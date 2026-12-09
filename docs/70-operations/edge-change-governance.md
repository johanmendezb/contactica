---
id: OPS-edge-change-governance
type: operations
title: "Edge change governance"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [OPS-release-process, OPS-runbook-p0, OPS-raci, OPS-observability, ARCH-edge-routing, PROD-case-analysis]
---

# Edge change governance

Case fact: the P0 starts with a WAF/CDN update made by the provider about two hours after the first go-live. The trigger is a change we do not control, so the edge is part of the release surface (position P11). Assumption: the edge is Azure Front Door with WAF and the provider can manage it as code (case analysis assumptions 16 and 17); if not, the same rules apply as a manual runbook with the same checks.

## Principles

| Principle | Rule |
| --- | --- |
| An edge change is a release | It has a change request, a risk class (Edge), approval, a window and a rollback |
| Versioned IaC | The complete Front Door profile (routes, rule sets, origin groups, WAF policy) lives in version control as Bicep or Terraform. Front Door Standard/Premium has no built-in configuration history, so the previous IaC version is the rollback (Verified: external verification Q15, 2026-12-07) |
| Previous known-good | The last version that passed the contract suite after propagation is tagged `known-good`. Rollback is redeploying it |
| Detection before Prevention | New or changed WAF rules start in Detection mode, with logs exported to a shared workspace, and move to Prevention only after review. Straight to Prevention only under active attack (Verified: Q16) |
| Contract tests after ANY edge change | The suite below runs after every change, however small, including provider-initiated ones |
| Propagation is part of the change | Most WAF policy deployments finish in under 20 minutes (Verified: Q16). A change is not "done" until the suite passes after that time |
| Joint calendar | One shared change calendar lists our releases and the provider's edge and platform changes |

## Edge contract test suite

Owned by engineering, executed by the provider (and also by our external monitors). It must run from the public internet through the real edge, not from inside the cluster.

| Check | Expectation |
| --- | --- |
| Critical routes (home, one product page, one article, contact page, lead form page, per migrated slice) | HTTP 200 and expected content marker |
| WordPress-served routes that still exist | HTTP 200 (coexistence intact) |
| Redirects (a sample from the versioned redirect map) | Single 301 or 308 hop to the expected target |
| Test lead submission through the real edge | `202 Accepted` style response; the lead appears in the leads database with `is_test = true` and reaches the CRM or its sandbox. Proves the WAF does not block the lead POST |
| Security and SEO headers | Expected `Strict-Transport-Security`, no unexpected `X-Robots-Tag` on production, `noindex` on non-production |
| Static assets and fonts | 200 with cache headers expected |
| Health | Origin group probes healthy for both WordPress and AKS origins |
| WAF behaviour | A harmless probe request that must be allowed; a known-bad probe request that must be blocked or logged according to the mode |

Output: pass or fail with the failing check named, written to a shared location. A failure after an edge change triggers the rollback decision at once (see the [P0 runbook](runbooks/p0-incident-runbook.md)).

## Change flow

```mermaid
flowchart TD
  R[Edge change request<br/>IaC diff, risk, window] --> J{On joint calendar,<br/>no freeze?}
  J -->|no| R
  J -->|yes| S[Apply to staging edge]
  S --> T1[Run contract suite]
  T1 -->|fail| R
  T1 -->|pass| P[Apply to production<br/>WAF rules in Detection]
  P --> W[Wait for propagation<br/>up to about 20 min]
  W --> T2[Run contract suite<br/>from outside]
  T2 -->|pass| K[Tag version known-good]
  T2 -->|fail| RB[Redeploy previous known-good,<br/>wait propagation, re-run suite]
  K --> V[Review Detection logs,<br/>then Prevention in a new change]
```

## Provider asks (contractual)

| Ask | Why |
| --- | --- |
| Edge configuration as versioned IaC with pull-request review that includes engineering | Visibility and rollback |
| Run the contract suite after any edge change and share the result | Closes the failure in the case |
| Notify the joint calendar before changing, with a minimum notice (proposal: 2 working days, except emergencies) | No surprise changes |
| Rollback authority: a named on-call who can redeploy the previous version within minutes | The case P0 requires an edge rollback requested by minute 15 |
| WAF diagnostic logs exported to a workspace we can read | Diagnose blocks without server access |
| Post-go-live freeze honoured | See [release process](release-process.md) |

## Limits

- The static fallback origin in Azure Blob Storage helps only when the AKS origin is unhealthy. It does not help when Front Door or the WAF is the failure (see [availability](../40-architecture/availability-and-zero-downtime.md)). This document is the control for that case.
- Rollback speed is bounded by propagation. We plan for the effect to appear late in the 15 to 30 minute window of the P0.
