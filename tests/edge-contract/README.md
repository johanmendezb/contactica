# Edge contract suite (`@contactica/edge-contract`)

A standalone Playwright project that checks the public edge (Azure Front Door, WAF, routing, the AKS origin and the WordPress coexistence) from the outside. It has no dependency on the monorepo apps and runs against any `BASE_URL`.

**The provider runs it after ANY edge change**, however small, including provider-initiated ones, and shares the result. Wait for propagation first (WAF policy changes can take up to about 20 minutes). A failure triggers the rollback decision: redeploy the previous known-good IaC and run the suite again. See `docs/70-operations/edge-change-governance.md`.

## Run

```bash
cd tests/edge-contract
npm install            # or pnpm install
npx playwright install chromium
BASE_URL=https://staging.example.com EXPECT_ENV=nonprod npx playwright test
BASE_URL=https://www.example.com EXPECT_ENV=production npx playwright test
```

| Variable | Meaning |
| --- | --- |
| `BASE_URL` | Required. Public URL through the real edge |
| `EXPECT_ENV` | `production` or `nonprod` (default). Production must not be noindex; non-production must be |
| `REDIRECT_MAP` | Path to a redirect CSV. Defaults to `redirect-map.csv` next to the suite or `seo/redirect-map.csv` |
| `CRITICAL_ROUTES_JSON` | Optional JSON array `[{"path":"/","titleIncludes":"regex"}]` to override the route list |
| `LEAD_PAYLOAD_JSON` | Optional override of the test lead payload if the form contract changes |

## What it checks

Critical routes return 200 with the expected title; static assets carry cache headers; every redirect in the map is a single 301/308 hop to a 200; security headers (HSTS, nosniff, referrer policy, CSP, framing); robots per environment; sitemap; a harmless WAF canary is allowed; a test lead POST to `/api/leads` through the edge returns `202`. The lead request carries `X-Synthetic-Test: edge-contract` so the app and worker can tag it `is_test` and keep it away from the real CRM. Reports are written to `results/` (JSON and HTML).
