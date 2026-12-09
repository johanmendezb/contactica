---
id: OPS-raci
type: operations
title: "Ownership and RACI"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md]
verified_at: n/a
updated: 2026-12-09
related: [ARCH-feature-flags, ADR-0014-feature-flags, OPS-environments, OPS-ci-cd, OPS-release-process, OPS-edge-change-governance, OPS-runbook-p0]
---

# Ownership and RACI

Decision: this matrix is our proposal to agree with the provider and the client in week 1. Case fact: the provider controls production and our team has no direct server access; every production release needs formal approval. The team is one Engineering lead, one Mid and one Junior (Case fact). Anything about provider staffing is an Assumption.

R = Responsible (does the work), A = Accountable (one per row, owns the outcome), C = Consulted, I = Informed. "Client product" means Product and Marketing on the client side.

| Activity | Eng lead | Mid | Junior | Provider | Client product / marketing | Client security |
| --- | --- | --- | --- | --- | --- | --- |
| Application code (web, lead-worker) | A | R | R | I | C | I |
| Container build (once per commit on main) | A | R | I | I | I | I |
| Image registry push (by digest, signed) | A | R | I | C | I | I |
| Kubernetes manifests (rendered, in the package) | A | R | I | C (reviews, applies) | I | C |
| Directus schema (snapshot, bootstrap script) | A | R | C | I | C | I |
| Flyway migrations (leads database) | A | R | C | C (applies) | I | C |
| Front Door / WAF configuration (IaC) | C | I | I | A / R | I | C |
| AKS cluster (nodes, upgrades, networking) | C | I | I | A / R | I | C |
| Databases and backups (PostgreSQL, Redis) | C | I | I | A / R | I | C |
| Secrets (Key Vault, rotation, workload identity) | C | I | I | A / R | I | C |
| Production deploy (apply the package) | C | I | I | A / R | I | I |
| Release approval (go or no-go) | R (presents evidence) | I | I | R (technical approval) | A (business approval) | C |
| Monitoring and alerting (app and external checks) | A / R | R | C | C (platform signals, access) | I | I |
| Incident command | A / R | R (tech lead support) | I | R (provider liaison) | I | C |
| Feature flags: registry and code (`flags/flags.yaml`, off behavior) | A | R | C | I | C | I |
| Feature flags: production toggle, kill switches (OFF) | A / R (on-call) | R (on-call) | I | I (informed, hosts the resource) | C (owner of `third-party-tags`) | I |
| Feature flags: production toggle, enabling a release flag | A | R | I | I | C (business go-live) | I |
| Feature flags: App Configuration resource and RBAC role grant | C | I | I | A / R | I | C |
| Rollback: application (previous digest) | C | I | I | A / R | I | I |
| Rollback: database (fix forward, N-1 compatible app) | A / R (prepares fix) | R | I | R (applies) | I | C |
| Rollback: edge (previous known-good IaC) | C | I | I | A / R | I | I |
| Stakeholder communication during incidents | A / R (Comms Owner) | I | I | C | I (receives) | I (receives) |

Notes:

- Production flag toggles (Decision, [ADR-0014](../90-decisions/ADR-0014-feature-flags.md)): the provider creates and hosts the App Configuration resource and grants our team a role limited to feature flag values (Assumption: the provider accepts a scoped role; verify). With that role our on-call toggles flags **without a deploy and without a provider ticket**; the provider is informed, not asked. Each toggle is audited by the Azure activity log. A `permission` flag needs a second human before it is enabled.
- One Accountable per row. Where the provider is Accountable for an action we cannot perform (no production credentials), our accountability is for the **input**: the signed package, the contract tests and the evidence.
- Decision: agents (AI) never appear as R for production rows. They assist engineering rows only, under the controls in the team and AI documents.
- The Junior is R only for rows where review by the Mid or lead is mandatory before merge (CODEOWNERS, see [pipeline](ci-cd-pipeline.md)).
- Release approval has two keys: technical (provider, based on the package evidence) and business (client product). Neither can approve alone.
- Assumption: the provider has an on-call contact reachable at any hour for incident rows. If not, that is a contractual ask (see [observability](observability.md) and [edge change governance](edge-change-governance.md)).
