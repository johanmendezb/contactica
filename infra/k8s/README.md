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

Blue serves all traffic (the HTTPRoute `web` has a single backendRef to the active color). Green is deployed next to it with the new digest and verified on the internal preview hostname (`web-preview` HTTPRoute, always green) before any user traffic. The release is one atomic switch; there are no weights or percentage steps.

1. Deploy green (new digest) and wait for ready: `kubectl -n contactica rollout status deploy/web-green`.
2. Run `smoke/` and the edge contract suite against the preview hostname.
3. Switch the backend from blue to green in one approved change:

```bash
kubectl -n contactica patch httproute web --type=json -p '[
  {"op":"replace","path":"/spec/rules/0/backendRefs/0/name","value":"web-green"}]'
```

4. Observe error rate and latency through the window (for example 60 minutes). Keep blue running.
5. After the window, scale blue to zero; the next release deploys to it.

## Low-risk patch (rolling update of the active color)

Release class `low-risk-patch` only (copy or style change, minor dependency patch; gates prove no schema, flag or behavior change). There is no switch: the active color is updated in place with `maxUnavailable: 0` and `maxSurge: 25%`, so capacity never drops.

```bash
# set the new digest on the ACTIVE color (blue or green, whichever the HTTPRoute points to)
kubectl -n contactica patch deploy web-blue --type=merge -p '{"spec":{"strategy":{"type":"RollingUpdate","rollingUpdate":{"maxUnavailable":0,"maxSurge":"25%"}}}}'
kubectl -n contactica set image deploy/web-blue web=<registry>/web@sha256:<new-digest>
kubectl -n contactica rollout status deploy/web-blue
# rollback (minutes):
kubectl -n contactica rollout undo deploy/web-blue
```

Run `smoke/` on the site hostname afterwards. Users reach new pods as they roll, which is why the class is allowed only when CI (`scripts/check-release-class.mjs`) proves the change is low risk.

## Rollback

Switch the backend back to blue. It takes seconds and needs no rebuild or redeploy, because blue is still running:

```bash
kubectl -n contactica patch httproute web --type=json -p '[
  {"op":"replace","path":"/spec/rules/0/backendRefs/0/name","value":"web-blue"}]'
```

Database changes are expand-only and N-1 compatible, so blue keeps working. Mistaken switch to a bad digest: re-point the idle color to the previous known-good digest from the previous package `release.json`, then switch.

## Notes

- The cms (Directus) has no HTTPRoute on purpose: the admin UI is private (editors reach it through a private path, TODO provider VPN or bastion).
- NetworkPolicies are default deny; allowed flows: gateway to web, web to cms, web to leads DB and Redis, cms to its DB, Redis and Blob, worker to leads DB and CRM.
- Pod Security `restricted` is enforced on the namespace: all pods run non-root with a read-only root filesystem.
