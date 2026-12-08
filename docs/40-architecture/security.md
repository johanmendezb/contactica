---
id: ARCH-security
type: architecture
title: "Security architecture"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [ARCH-target-architecture, ARCH-system-context, ARCH-edge-routing]
---

# Security architecture

The client is in financial services; regulatory scope is unknown (Assumption), so controls below are a defensible baseline to tighten once the regulatory regime is confirmed.

## Network exposure

| Surface | Exposure |
| --- | --- |
| Public web (Next.js) | Via Front Door only; origin accepts traffic from Front Door (private link or `X-Azure-FDID` header check) |
| Directus API | In-cluster only, reachable by Next.js through a ClusterIP service and NetworkPolicy |
| Directus admin | Private only: VPN or private endpoint, or a Front Door route restricted by IP allowlist as the minimum |
| PostgreSQL, Redis, Key Vault | Private endpoints, no public access |
| Preview and draft routes | Secret-protected, `noindex`, not cached |

## Identity and secrets

- Workload Identity with the Key Vault Secrets Store CSI driver; no secrets in manifests, images or Git (Verified: external verification Q18).
- Engineering never receives production credentials; the provider applies the delivery package (Case fact on access, Decision on the model).
- CI uses short-lived OIDC federation; secret scanning gates every pull request.
- Directus SSO needs a paid license; without it editors use local accounts with MFA compensating controls (Verified: external verification Q9).

## WAF governance

- Managed Default Rule Set plus bot rules on Premium (Verified: external verification Q16).
- New rules start in Detection, logs go to the shared workspace, exclusions are tuned for weeks, then Prevention.
- Every WAF change is a release item in IaC with contract tests and up to about 20 minutes propagation; a last-known-good version is kept.

## Forms abuse

- Rate limiting at Front Door per client IP and at the route handler (Redis counters).
- Bot protection (managed WAF bot rules plus an invisible challenge; vendor is an Assumption).
- Payload size cap, allowed field types only, server-side validation against the schema generated from the form definition.
- Idempotency key per submission so a replay does not create duplicates.
- Honest limit: leads blocked at the WAF never reach our origin, so they are not in the outbox.

## PII in the leads database

| Control | Proposal |
| --- | --- |
| Separation | `leads` is its own database, owned by Flyway, separate role from Directus |
| Encryption | At rest by the service; TLS in transit; column-level encryption for sensitive fields if regulation requires (Assumption) |
| Retention | Delivered leads purged or anonymized after a period agreed with the client; dead letters reviewed and closed |
| Access | Roles: app writer, worker, read-only analyst; no shared admin; access audited |
| Logs | No PII in logs or traces; correlation ids only; redaction tests in CI |

## Supply chain

- Dependency and image scanning, SAST, SBOM per image, images signed and deployed by digest.
- The provider verifies the signature before applying (proposal).
- Lockfiles committed; pinned Directus 12.x tag.

## Headers and third-party scripts

- CSP with nonces for first-party scripts, allowlist for the GTM and vendor hosts, `frame-ancestors` restricted, HSTS, `X-Content-Type-Options`, strict `Referrer-Policy`.
- Tags load through `next/script` after consent; every tag has a business owner and goes through Marketing, Data and Media sign-off (Decision D-10).
- Report-only CSP first, then enforce.
