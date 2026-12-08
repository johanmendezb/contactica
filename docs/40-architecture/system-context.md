---
id: ARCH-system-context
type: architecture
title: "System context"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [ARCH-target-architecture, ARCH-security, PROD-case-analysis]
---

# System context

Who and what touches the platform, and where trust changes. The internals are in [target architecture](target-architecture.md).

## Actors

| Actor | Interaction | Label |
| --- | --- | --- |
| Visitors (prospects and customers) | Browse the portal and microsites, submit lead forms | Case fact: a main portal plus several microsites with CRM lead forms |
| Editors | Create and publish content in the CMS | Decision: Directus editors with role-based access |
| Marketing, Data, Media | Own tags, pixels and campaign mapping; approve tag changes | Case fact: GTM and pixels degrade Core Web Vitals; Decision: tag governance with owner sign-off |
| Infrastructure provider | Operates Azure, applies releases, owns production access | Case fact: external provider controls production; no direct server or real-time log access |
| Engineering team (1 lead, 1 Mid, 1 Junior) | Builds, validates, packages releases, owns application code and edge contracts | Case fact (team size) |
| CRM | Receives leads from the lead worker | Assumption: vendor and API unknown; reached through an adapter |
| Analytics and advertising vendors | Receive events from the browser (GTM, pixels) | Case fact: GTM and pixels are in use; vendors unnamed |
| Search engines | Crawl and index public URLs | Decision: SEO continuity is a hard requirement |

## Systems

- **Public edge:** Azure Front Door with WAF, the single public entry (Decision, see [ADR-0004](../90-decisions/ADR-0004-edge-coexistence-strangler-fig.md)).
- **Legacy WordPress:** the existing origin, kept alive until each slice is retired.
- **Modernized platform on AKS:** Next.js web, Directus CMS, lead worker, with managed PostgreSQL, Redis and Blob Storage.
- **Static fallback origin:** pre-rendered critical pages in Blob Storage.
- **Observability:** Azure Monitor and Application Insights, read-only for engineering (Assumption: provider grants the roles, see [external verification](external-verification.md) Q21).

## Trust boundaries

1. **Internet to edge:** untrusted traffic; WAF, rate limiting and bot controls apply.
2. **Edge to origins:** only Front Door reaches the origins; origins reject direct traffic (Decision).
3. **Provider-owned versus engineering-owned:** the provider holds production credentials and applies changes; engineering never holds them (Case fact on access; Decision on the delivery package).
4. **Public web versus admin:** the Directus admin sits behind a private boundary, not on the public route table.
5. **Application versus third parties:** vendor scripts run in the visitor browser under a CSP; the CRM is reached only from the lead worker.

```mermaid
flowchart LR
  V[Visitors] -->|HTTPS| FD[Azure Front Door and WAF]
  S[Search engines] --> FD
  ED[Editors] -->|private access| CMS
  subgraph PROV[Provider-owned Azure]
    FD
    WP[Legacy WordPress origin]
    FB[Static fallback in Blob]
  end
  subgraph ENG[Engineering-owned application]
    WEB[Next.js web]
    CMS[Directus CMS]
    LW[lead-worker]
  end
  FD --> WP
  FD --> WEB
  FD -.->|failover| FB
  WEB --> CMS
  WEB --> LW
  LW -->|adapter| CRM[CRM]
  V -.->|browser scripts| AN[Analytics and ad vendors]
  PR[Provider operators] -->|apply delivery package| ENG
  ENG -->|telemetry| MON[Azure Monitor and App Insights]
  MARK[Marketing Data Media] -->|tag approvals| WEB
```

## Open assumptions

CRM vendor and delivery API, regulatory regime (data residency, retention), analytics vendor list and consent platform are unknown and tracked in the open questions of the state layer. Nothing here asserts them as facts.
