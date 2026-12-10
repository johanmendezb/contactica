---
id: OPS-ci-cd
type: operations
title: "CI/CD pipeline"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-09
related: [OPS-delivery-package, OPS-release-process, OPS-environments, OPS-raci, QA-testing-strategy, QA-budgets, QA-dod, ADR-0008-ci-github-actions-delivery-package]
---

# CI/CD pipeline

Case fact: production is controlled by an external provider, releases need formal approval, and we have no direct server access. Decision (position P10): GitHub Actions validates everything on our side and produces one provider-agnostic, versioned delivery package. The provider applies it with its own pipeline and credentials. We never hold production credentials. The decision record is [ADR-0008](../90-decisions/ADR-0008-ci-github-actions-delivery-package.md).

## The diagram

```mermaid
flowchart LR
  subgraph PR["1. Pull request (blocking)"]
    direction TB
    A1[Install, frozen lockfile] --> A2[Lint and typecheck]
    A2 --> A3[Unit tests]
    A3 --> A4[Integration: ephemeral Postgres,<br/>Directus schema apply,<br/>Flyway migrate and validate]
    A4 --> A5[E2E Playwright<br/>critical journeys]
    A5 --> A6[axe accessibility]
    A6 --> A7[Lighthouse CI budgets]
    A7 --> A8[Redirect map and SEO checks]
    A8 --> A9[gitleaks, dependency audit,<br/>CodeQL and Semgrep]
    A9 --> A10[AI review, advisory only]
  end
  subgraph MAIN["2. Main build (once)"]
    direction TB
    B1[Build image once<br/>tag by SHA] --> B2[Push, record digest]
    B2 --> B3[Trivy scan]
    B3 --> B4[SBOM with syft]
    B4 --> B5[cosign sign]
  end
  subgraph STG["3. Staging (rehearsal)"]
    direction TB
    C1[Deploy the exact digest] --> C2[Smoke tests]
    C2 --> C3[E2E and edge contract tests]
    C3 --> C4[Rollback rehearsal]
  end
  subgraph HAND["4. Handoff"]
    direction TB
    D1[Generate delivery package<br/>and evidence] --> D2[Sign and publish]
    D2 --> D3{Release approval<br/>provider and client}
  end
  subgraph PROD["5. Production (provider applies)"]
    direction TB
    E1[Flyway expand, Directus schema,<br/>deploy green] --> E2[Smoke by provider]
    E2 --> E3[Switch traffic]
    E3 --> E4[Observe and verify<br/>with external checks]
  end
  PR -->|merge to main| MAIN --> STG --> HAND -->|approved| PROD
  E4 -.->|any failure: previous digest| E1
```

Reading guide: every box in stages 1 to 3 is a blocking gate except the AI review. Stage 5 is executed by the provider; our part is the package, the smoke tests it runs and the external verification.

## Principles

| Principle | Rule | Why |
| --- | --- | --- |
| Build once | The image is built a single time on main, tagged by commit SHA, referenced everywhere by digest | What is tested is exactly what runs in production |
| Evidence replaces trust | Every gate writes a report that goes into the package `evidence/` folder | The provider and the client approve on evidence, not on our word |
| No production credentials | Our pipeline can publish to the registry and to a package store; it cannot touch production | Case fact: the provider controls production; also a security boundary |
| Fail early, cheap first | Fast gates run first; E2E and Lighthouse after | A Junior gets feedback in minutes |
| Deterministic gates decide | AI review is advisory; it is never the sole approver | Position P16 |

## Gate table

Blocking means the PR cannot merge (stage 1) or the package cannot be generated (stages 2 and 3) when the gate fails.

| Stage | Gate | Tool | Blocking? | Owner of a failure |
| --- | --- | --- | --- | --- |
| PR | Install with frozen lockfile | pnpm `--frozen-lockfile` | Yes | PR author |
| PR | Lint | ESLint | Yes | PR author |
| PR | Typecheck | TypeScript `tsc --noEmit` | Yes | PR author |
| PR | Unit tests | Vitest | Yes | PR author |
| PR | Integration: Directus schema apply and drift check, Flyway `migrate` then `validate` on an ephemeral Postgres | Docker services in Actions, Directus CLI, Flyway Community image | Yes | PR author; Eng lead for schema ownership questions |
| PR | CRM adapter contract test (against a stub that mirrors the agreed contract) | Vitest plus a recorded contract | Yes | PR author |
| PR | E2E on critical journeys | Playwright | Yes | PR author |
| PR | Accessibility | axe via Playwright | Yes for serious and critical violations | PR author; Junior owns the rule set |
| PR | Performance budgets | Lighthouse CI | Yes on budget assertions, warn on score | PR author; Eng lead for budget changes |
| PR | Redirect map test (every legacy URL returns 200 or one 301/308, no chains, no 404) | Custom script in CI | Yes | Mid (owner of the map) |
| PR | SEO checks (canonical, noindex on non-prod, sitemap validity, JSON-LD) | Custom checks plus a JSON-LD validator | Yes | Mid and Junior |
| PR | Secret scan | gitleaks | Yes | PR author; rotate the secret if real |
| PR | Dependency audit | `pnpm audit` (high and critical) | Yes for high and critical with a fix available | Eng lead triages |
| PR | SAST | CodeQL and Semgrep | Yes for high severity | PR author |
| PR | Release class matches the diff (label `release-class:<name>`, default `standard`; `low-risk-patch` rejected if migrations, `flags/flags.yaml`, Directus snapshot, API or lead contracts changed; `hotfix` needs an incident id) | `scripts/check-release-class.mjs` | Yes | PR author; tech lead for class disputes |
| PR | AI review | Review agent comment | No (advisory) | Human reviewer decides |
| Main | Image build, tag by SHA, push, record digest | Docker Buildx, container registry | Yes | Eng lead |
| Main | Image vulnerability scan | Trivy | Yes for critical with fix available | Eng lead |
| Main | SBOM | syft | Yes (must exist) | Eng lead |
| Main | Signing | cosign | Yes (must verify) | Eng lead |
| Staging | Deploy exact digest | Provider-run apply, or our staging runner if we are granted one | Yes | Provider for the apply, Eng lead for the content |
| Staging | Smoke tests | Package `smoke/` | Yes | Mid |
| Staging | E2E and edge contract tests | Playwright | Yes | Mid |
| Staging | Rollback rehearsal (apply previous digest, verify, re-apply) | Package `ROLLBACK.md` steps | Yes for each release that changes a database | Eng lead |
| Handoff | Package assembly and verification (manifest matches digests, signature verifies) | Package generator script | Yes | Eng lead |
| Production | Provider smoke, observation window, external synthetic check | Package `smoke/`, external availability tests | Yes (failure triggers rollback) | Provider applies, Eng lead verifies |

Assumption: Trivy, syft, cosign, gitleaks, CodeQL and Semgrep are acceptable to the client security team. Thresholds are proposals to tune in the first two weeks of use.

## Branching and review

Decision: trunk-based development with short-lived branches.

| Rule | Detail |
| --- | --- |
| Trunk | `main` is always releasable; protected |
| Branches | Short-lived, merged within a day or two; small PRs (target under about 400 changed lines) |
| Feature flags | Unfinished work ships dark behind a flag rather than on a long branch |
| CODEOWNERS | Application code: Eng lead and Mid. `directus/` and `flyway/`: Eng lead required. `infra/` and edge IaC: Eng lead required. `docs/`: any owner. Junior PRs always get a Mid or lead review |
| Required checks | All blocking PR gates above, at least one human approval, conversation resolved, branch up to date |
| Merge | Squash merge; the commit message feeds the release note |
| Releases | Every merge to main can produce a package; whether it is sent to the provider is a release decision (see [release process](release-process.md)) |

## Failure handling

- A red gate is fixed by its owner, not skipped. Bypass of a required check is not allowed; an emergency fix goes through the same gates, shortened only by running a smaller E2E subset tagged `@critical`.
- A flaky test is quarantined within one working day and tracked as a defect; it is not retried silently more than once.
- If staging rehearsal fails, no package is released. The provider is never asked to apply a package that has not been rehearsed.

## Running on GitHub without cloud secrets (Decision, 2026-12-09)

Every job that can run without secrets does. `release.yml` builds the three images, scans them (Trivy, fixable critical findings fail the build), writes SBOMs and assembles the delivery package as an artifact. It pushes, signs (keyless cosign) and logs in to a registry only when the repository variable `REGISTRY_PREFIX` is set (GHCR with `GITHUB_TOKEN`, or ACR with OIDC federation through `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `ACR_NAME`). Without it the package carries local image ids and the run says so. `edge-contract.yml` is skipped until a target URL exists. Lighthouse is report-only until budgets are calibrated on hosted runners.
