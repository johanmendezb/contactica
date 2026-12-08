---
id: ADR-0008-ci-github-actions-delivery-package
type: decision
title: "ADR-0008: GitHub Actions validation and a provider-agnostic delivery package"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-08
related: [OPS-ci-cd, OPS-delivery-package, OPS-release-process, QA-testing-strategy]
---

# ADR-0008: GitHub Actions validation and a provider-agnostic delivery package

## Context

- Case fact: production is controlled by an external provider; our team has no direct server access; every production release needs formal approval; the goal is fewer blocks and emergency rollbacks.
- Case fact: changes to forms and structure are slow and regression-prone.
- Assumption: GitHub is acceptable for source and CI on our side; the provider has its own pipeline and credentials and can consume an artifact from a package store (case analysis assumption 25).
- Constraint: the team is a lead, one Mid and one Junior. Verified: Flyway Community has no `undo`, so migrations are forward-only (external verification Q22).

## Decision

1. GitHub Actions runs all validation: lint, types, unit, integration (ephemeral Postgres, Directus schema apply, Flyway migrate and validate), Playwright E2E, axe, Lighthouse CI, redirect and SEO checks, gitleaks, dependency audit, CodeQL and Semgrep, with AI review advisory only.
2. The image is built once on main, tagged by SHA and referenced by digest everywhere. It is scanned (Trivy), gets an SBOM (syft) and is signed (cosign).
3. The pipeline produces a versioned, signed delivery package (manifest with digests, rendered Kubernetes manifests, Directus snapshot and bootstrap, Flyway migrations, smoke tests, rollback steps, release note, evidence). The provider applies it with its own pipeline; we never hold production credentials.
4. Staging rehearses the exact package, including rollback, before any request for approval.
5. Trunk-based development with short PRs, CODEOWNERS and required checks.

Rationale: the package is a boundary the provider can audit and automate, it turns our evidence into the approval, and it makes the provider's work an apply, not a build. See [CI/CD pipeline](../70-operations/ci-cd-pipeline.md) and [delivery package](../70-operations/delivery-package.md).

## Alternatives considered

| Option | Why not |
| --- | --- |
| Hand the provider the source and ask it to build | Slow, error-prone, builds differ from what we tested, adds provider work |
| Our pipeline deploys to production directly | Case fact forbids it; we would hold production credentials |
| Provider-native pipeline as the only CI (for example Azure DevOps) | Splits validation from authorship, slow feedback for a three-person team; the package still works with any provider pipeline |
| Rebuild images per environment | What is tested is not what runs |
| Mutable tags instead of digests | Not reproducible; rollback is ambiguous |
| Helm chart only | Possible and allowed inside the package (values), but rendered manifests are easier for a provider to review |

## Consequences

- Positive: the same artifact flows from PR to production; approval is evidence based; rollback is a known previous digest.
- Positive: the provider's pipeline can change without changing ours.
- Negative: we maintain a package generator and a package store; the provider must agree to consume it (to confirm in week 1).
- Negative: staging parity is required and not yet confirmed (risk R12).
- Follow-ups: verify provider access to the package store; choose Helm values or rendered manifests with the provider; agree gate thresholds after two weeks of data.
