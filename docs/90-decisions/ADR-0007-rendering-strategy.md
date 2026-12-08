---
id: ADR-0007-rendering-strategy
type: decision
title: "Rendering strategy: static and ISR with tag revalidation"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [ARCH-rendering, ARCH-target-architecture]
---

# ADR-0007: Rendering strategy: static and ISR with tag revalidation

## Context
Core Web Vitals and SEO are core problems. Content changes through Directus. Verified: Next.js 16 supports Cache Components and tag-based revalidation; multiple pods keep per-pod caches by default, so a shared cache handler, a shared Server Actions encryption key and a deploymentId are required (external verification Q10, Q11).

## Decision
Pre-render home, product, landing, article and listing pages (SSG or ISR) with cache tags; a non-blocking Directus Flow calls a signed `/api/revalidate` route that runs `revalidateTag`. Use SSR only for request-dependent parts of search and simulators. Preview uses draft mode and is never cached. A Redis-backed cache handler is shared by all pods.

## Alternatives considered
- Full SSR everywhere: higher latency and load, worse Core Web Vitals, no benefit for mostly static content.
- Time-based revalidation only: stale content after publish.
- Per-pod cache with Front Door in front only: inconsistent pages across replicas.
- Pure SSG with rebuild per publish: long builds, slow editorial feedback.

## Consequences
Positive: fast pages, cheap runtime, fresh content after publish. Negative: Redis cache handler is a component to build and operate; webhook storms on bulk imports need debouncing; behavior when Directus is down depends on cached pages. Follow-up: staging test of invalidation across replicas.

## Status
Proposed.

## Related
[Rendering and caching](../40-architecture/rendering-and-caching.md)
