---
id: META-glossary
type: meta
title: "Glossary"
status: current
confidence: proposed
sources: []
verified_at: n/a
updated: 2026-12-07
related: [META-conventions]
---

# Glossary

| Term | Meaning |
| --- | --- |
| ADR | Architecture decision record: one decision with context, alternatives and consequences. |
| SLI | Service level indicator: a measured quantity, such as the share of successful requests. |
| SLO | Service level objective: the target for an SLI over a window. |
| SLA | Service level agreement: a contractual commitment, usually with penalties. |
| RTO | Recovery time objective: how long a service may be down before recovery. |
| RPO | Recovery point objective: how much recent data may be lost. |
| ISR | Incremental static regeneration: static pages re-built in the background after a time or on demand. |
| SSG | Static site generation: pages rendered at build time. |
| SSR | Server-side rendering: pages rendered per request. |
| CWV | Core Web Vitals: Google's page experience metrics (LCP, INP, CLS). |
| LCP | Largest Contentful Paint: time until the main content is visible. |
| INP | Interaction to Next Paint: responsiveness to user input. |
| CLS | Cumulative Layout Shift: visual stability of the page while loading. |
| WAF | Web application firewall: filters malicious HTTP traffic at the edge. |
| CDN | Content delivery network: caches content close to users. |
| Origin | The backend server a CDN or edge fetches content from. |
| Strangler fig | Migrating a legacy site by routing paths one at a time to the new system until the old one is empty. |
| Outbox | Pattern: write the event in the same database transaction as the data, and publish it from a separate worker. |
| Idempotency key | A client-supplied key that makes a repeated request produce one effect. |
| DLQ | Dead-letter queue: where messages go after repeated processing failures. |
| Blue/green | Two full environments; traffic switches from the old (blue) to the new (green) in one atomic change. Our web release strategy (ADR-0009). |
| Canary | Release to a small share of traffic first, then widen if healthy. Not adopted, see ADR-0009. |
| Rolling update | Replace instances gradually so capacity never drops to zero. Used for Directus and the lead-worker as a platform default, not for the public web. |
| Readiness probe | Kubernetes check that a pod can receive traffic. |
| Liveness probe | Kubernetes check that a pod is alive; failing restarts it. |
| Startup probe | Kubernetes check that slow-starting apps finished booting before other probes run. |
| Delivery package | Versioned, provider-agnostic bundle: image digests, manifests, migrations, evidence and runbooks. |
| Expand/contract | Two-step schema change: add the new shape compatibly, migrate, then remove the old shape. |
| M2A | Directus many-to-any relation, used to build ordered page blocks. |
| Schema snapshot | Exported Directus schema file kept in git and applied across environments. |
| P0 | Highest-severity incident: critical service down or data at risk, all hands. |
| Release class | Deployment strategy per type of release (standard, low-risk-patch, hotfix, high-uncertainty-feature, schema-change, edge-change, cms-worker), declared in `release.json` and approved in the change request. |
