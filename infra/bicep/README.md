# infra/bicep

Skeleton Bicep for the target Azure estate: Front Door Premium with WAF (origin groups `wordpress` and `aks`, plus the static fallback as a lower priority origin of the AKS group), AKS over 3 zones with workload identity, zone-redundant PostgreSQL Flexible Server with two databases (`content`, `leads`), zone-redundant Redis, Key Vault, Storage (media and static fallback) and monitoring (Log Analytics, Application Insights, availability test).

These files are **proposals to hand to the provider**. Case fact: the provider controls production, so the provider owns `apply`. Decision: our team reviews every edge and infrastructure change as code (see edge change governance). Hostnames, networking (private endpoints, delegated subnets), SKUs and API versions marked `TODO` must be aligned with the provider standards before use. API versions should be re-checked at apply time.

WAF starts in `Detection` mode with the Microsoft default rule set. Moving to `Prevention` is a separate, reviewed change followed by the edge contract suite.

## What-if workflow

```bash
az deployment group what-if -g <rg> --template-file infra/bicep/main.bicep \
  --parameters infra/bicep/params/staging.bicepparam
# review the diff in the pull request, apply to staging, run tests/edge-contract,
# wait for edge propagation (up to about 20 minutes), re-run, then repeat for production.
```

Rollback is redeploying the previous tagged known-good version of these files. `az bicep build --file infra/bicep/main.bicep` is the lint step.
