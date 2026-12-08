# infra/k8s

Kustomize manifests for the Contactica workloads on AKS. Proposal to hand to the provider: the provider applies, we never hold production credentials (ADR-0008).

Layout: `base/` (namespace, web blue and green, cms, lead-worker, Gateway API, PDBs, HPAs, NetworkPolicies, ServiceAccounts with Workload Identity, Key Vault CSI `SecretProviderClass`) and `overlays/staging`, `overlays/production` (hostnames, replicas, noindex on staging).

Render and check:

```bash
kubectl kustomize infra/k8s/overlays/production > /tmp/prod.yaml
docker run --rm -v /tmp:/w ghcr.io/yannh/kubeconform -strict -ignore-missing-schemas -summary /w/prod.yaml
```

Image references use placeholder **slot names** (`contactica-web-blue`, `contactica-web-green`, `contactica-cms`, `contactica-lead-worker`) that kustomize `images:` pins to `registry/<repository>@sha256:...`. The two web slots are not two repositories: both resolve to the same repository (`<registry>/web`) and differ only by digest (blue holds the previous release digest, green the new one), which is the only way kustomize can pin two digests of one repository in one overlay. `scripts/delivery-package.mjs` writes the real digests; tags are never used. The release id `NEXT_DEPLOYMENT_ID` is baked into the web image at build time (Dockerfile `ARG` and `ENV`), so a new digest brings a new id and the shared Redis cache of blue and green never mixes; it is deliberately not set per Deployment here. The web container writes its ISR cache to `/app/apps/web/.next/cache` (an `emptyDir`, because the root filesystem is read-only). Placeholders to fill per environment are marked `TODO` (client IDs, tenant, Key Vault name, CIDRs, GatewayClass, hostnames).

## Blue/green switch

Blue serves 100 percent, green is deployed with the new digest and tested on the preview hostname (`web-preview` HTTPRoute, always 100 percent green).

1. Deploy green (new digest) and wait for ready: `kubectl -n contactica rollout status deploy/web-green`.
2. Run `smoke/` (edge contract suite) against the preview hostname.
3. Switch traffic by patching the weights (low risk: straight to 100; high risk: 10, 50, 100 with an observation pause each):

```bash
kubectl -n contactica patch httproute web --type=json -p '[
  {"op":"replace","path":"/spec/rules/0/backendRefs/0/weight","value":0},
  {"op":"replace","path":"/spec/rules/0/backendRefs/1/weight","value":100}]'
```

4. Observe error rate and latency through the window. Keep blue running.

## Rollback

Set the weights back (blue 100, green 0) with the same patch reversed. It takes seconds and needs no rebuild. Database changes are expand-only and N-1 compatible, so blue keeps working. After the window, scale the idle color down; the next release deploys to it.

Mistaken switch to a bad digest: re-point the idle color to the previous known-good digest from the previous package `release.json`, then switch.

## Notes

- The cms (Directus) has no HTTPRoute on purpose: the admin UI is private (editors reach it through a private path, TODO provider VPN or bastion).
- NetworkPolicies are default deny; allowed flows: gateway to web, web to cms, web to leads DB and Redis, cms to its DB, Redis and Blob, worker to leads DB and CRM.
- Pod Security `restricted` is enforced on the namespace: all pods run non-root with a read-only root filesystem.
