---
id: OPS-delivery-package
type: operations
title: "Delivery package"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-09
related: [OPS-ci-cd, OPS-release-process, OPS-environments, OPS-raci, ADR-0008-ci-github-actions-delivery-package, ARCH-availability]
---

# Delivery package

Case fact: the provider controls production, there is no direct server access for our team, and the objective of the pillar is to "minimize blocks and emergency rollbacks" (case wording). Decision (P10): we hand the provider a self-contained, versioned, signed package that it can review and apply without our source code, our CI or our credentials.

## Layout

```text
delivery-package-<version>/
  release.json            manifest: version, git SHA, digests, tool versions, checksums
  RELEASE-NOTE.md         what changes, risk class, approvals
  ROLLBACK.md             exact steps and previous known-good versions
  k8s/                    rendered manifests (or Helm values) pinned to image digests
  directus/
    schema-snapshot.yaml  data-model snapshot (collections, fields, relations)
    bootstrap/            versioned script for permissions, policies and flows
  flyway/
    sql/                  forward-only migrations V<n>__<name>.sql
    flyway.conf.example   placeholders only, no secrets
  smoke/                  tests the provider runs (README, config, runner)
  evidence/
    tests/                unit, integration, E2E reports
    security/             gitleaks, audit, SAST, Trivy reports
    sbom/                 syft output (SPDX or CycloneDX)
    lighthouse/           reports and budget assertions
    seo/                  redirect map test and SEO check output
    staging-rehearsal/    smoke, E2E and rollback rehearsal results
  SIGNATURES/             cosign signature of the package and image attestations
```

## Contents in detail

| Item | Content | Notes |
| --- | --- | --- |
| `release.json` | Package version, git SHA, build time, image references by digest (web, cms, lead-worker), Flyway version, Directus version, previous release version, migration list with checksums, risk class, `release_class` (default `standard`) and `incident_id` for a hotfix, package file checksums | One source for the provider's change record |
| `k8s/` | Manifests for web (blue and green Deployments), cms, lead-worker, HTTPRoute with a single backendRef, probes, PodDisruptionBudgets, network policies. Secrets are references to Key Vault via workload identity, never values | Environment values are a separate overlay owned by the provider |
| `directus/` | Snapshot covers the data model only; permissions, policies and flows are in the bootstrap script, applied through the Directus API | Position P4; Directus and Flyway use separate databases |
| `flyway/` | Only new migrations since the previous release, plus the full history for validation. Forward-only (Flyway undo is a paid edition; External verification Q22) | Expand now, contract in a later release |
| `smoke/` | A runner with plain configuration (base URL, preview hostname, test lead identity) that the provider executes against green before switching traffic | Must run with no access to our repo |
| `ROLLBACK.md` | Rendered per release class (the generator takes `--release-class`, default `standard`, and rejects unknown values): switch back to blue for `standard`, `hotfix` and `schema-change`; `kubectl rollout undo` for `low-risk-patch` and `cms-worker`; flag off first for `high-uncertainty-feature`; previous IaC for `edge-change`. App: re-point to the previous digests. Database: no undo; the previous app version is N-1 compatible with the expanded schema; a fix-forward path is written per migration. Edge: redeploy the previous IaC version | Rehearsed in staging |
| `RELEASE-NOTE.md` | Release note template (see [templates](../00-meta/templates/release-note.md)), including approvals | |
| `evidence/` | Output of every blocking gate in the [pipeline](ci-cd-pipeline.md) | Evidence replaces trust |

## Versioning and signing

| Aspect | Rule |
| --- | --- |
| Version | Calendar and sequence: `YYYY.MM.DD-N`, with the git SHA recorded inside `release.json` |
| Immutability | A published package is never edited; a fix is a new version |
| Image identity | Images are referenced by digest (`name@sha256:...`), never by a mutable tag |
| Signing | cosign signs images and the package archive; the public key is shared with the provider once, out of band |
| Provenance | SBOM per image; the build is traceable from digest to commit |
| Retention | At least the last 10 packages kept, so the previous known-good is always available |
| Distribution | A package store we write to and the provider reads from (registry artifact or storage container); Assumption: the provider can pull from it. Otherwise delivery by agreed secure transfer |

## How the provider applies it

The order is fixed. It is the same in staging and production.

| Step | Action | Check before moving on |
| --- | --- | --- |
| 0 | Verify signatures and checksums against `release.json` | Verification passes |
| 1 | Apply Flyway **expand** migrations (additive only: new nullable columns, new tables, new indexes created concurrently) | `flyway validate` and `info` clean. The running version still works (N-1 compatible) |
| 2 | Apply Directus schema snapshot, then the bootstrap script | Schema diff is empty afterwards |
| 3 | Deploy green (new digests); blue keeps serving | Probes ready |
| 4 | Run `smoke/` against the internal preview hostname of green | All smoke checks pass |
| 5 | Switch the HTTPRoute backend from blue to green in one approved change (no weights, no percentage steps) | Error rate and latency stable |
| 6 | Observe for the agreed window with blue still running; we run the external checks and a test lead | Window ends clean |
| 7 | Retire blue. Contract migrations (drop or tighten) are included only in a **later** release, after the previous app version is gone | Separate release, separate approval |

Rollback at steps 3 to 6 is switching the backend back to blue (seconds, no redeploy), which is instant because blue is still running and shares the same databases (safe because of expand/contract; see [availability](../40-architecture/availability-and-zero-downtime.md)). The order above is the `standard` class and also the base of `hotfix` (expedited: preview-only smoke, short window) and `high-uncertainty-feature` (feature OFF, then flag steps). A `low-risk-patch` replaces steps 3 to 5 with a rolling update of the active color. The class is declared in `release.json` and checked in CI by `scripts/check-release-class.mjs` (see [release process](release-process.md)). Directus and the lead-worker use the plain Kubernetes rolling update (platform default).

## Acceptance criteria

A package is acceptable to hand over only when all hold.

| Criterion | Evidence |
| --- | --- |
| All blocking gates green on the exact commit | `evidence/` reports |
| Image digests in `release.json` equal the digests deployed to staging | Staging rehearsal output |
| Signature and SBOM verify | `SIGNATURES/`, `evidence/sbom/` |
| Smoke tests and edge contract tests pass on staging | `evidence/staging-rehearsal/` |
| Rollback rehearsed on staging in the last package cycle | Same folder |
| Migrations are forward-only and N-1 compatible, with a written fix-forward path | `flyway/`, `ROLLBACK.md` |
| Lighthouse budgets and SEO checks pass | `evidence/lighthouse/`, `evidence/seo/` |
| Release note names the risk class and the approvers | `RELEASE-NOTE.md` |

## How this minimizes blocks and emergency rollbacks

| Source of blocks today (Case fact: slow, regression-prone changes; formal approvals) | Package response |
| --- | --- |
| The provider has to interpret our source or build it | It receives rendered manifests, digests and runnable smoke tests: apply, not build |
| Approval stalls for lack of information | One folder with risk class, evidence and rollback; the approver reads, not asks |
| Surprises at apply time | The exact package was already applied and rolled back in staging |
| Emergency rollbacks | Blue/green keeps the previous version live; database changes are expand/contract so rollback never needs a database undo |
| Back and forth about "what exactly changed" | The manifest lists digests, migrations and the diff since the previous version |

Honest limit: the package cannot protect against a change made outside it, such as a provider edge change. That risk is handled by [edge change governance](edge-change-governance.md).
