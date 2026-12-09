#!/usr/bin/env node
// Builds the provider-agnostic delivery package (docs/70-operations/delivery-package.md). Node only, no dependencies.
// Usage:
//   node scripts/delivery-package.mjs --release 2026.12.11-1 \
//     --web-digest sha256:<64hex> --cms-digest sha256:<64hex> --worker-digest sha256:<64hex> \
//     [--previous-release 2026.12.04-1] [--previous-web-digest sha256:..] [--registry host/path]
//     [--evidence-dir path] [--risk-class Standard|High|Edge] [--out dist/delivery]
//     [--release-class standard|low-risk-patch|hotfix|high-uncertainty-feature|schema-change|edge-change|cms-worker] [--incident-id INC-123 (hotfix)]
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);
const argv = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback;
};
const fail = (m) => {
  console.error(`delivery-package: ${m}`);
  process.exit(1);
};

const release = arg('release');
if (!release || !/^\d{4}\.\d{2}\.\d{2}-\d+$/.test(release)) fail('--release is required and must look like YYYY.MM.DD-N');
const digest = (name) => {
  const v = arg(name);
  if (!v) fail(`--${name} is required`);
  const d = v.startsWith('sha256:') ? v : `sha256:${v}`;
  if (!/^sha256:[0-9a-f]{64}$/.test(d)) fail(`--${name} must be sha256:<64 hex chars>`);
  return d;
};
const webDigest = digest('web-digest');
const cmsDigest = digest('cms-digest');
const workerDigest = digest('worker-digest');
const prevWebDigest = arg('previous-web-digest') ? digest('previous-web-digest') : webDigest;
const registry = arg('registry', 'REGISTRY.azurecr.io/contactica');
const previousRelease = arg('previous-release', 'none');
const riskClass = arg('risk-class', 'Standard');
const RELEASE_CLASSES = ['standard', 'low-risk-patch', 'hotfix', 'high-uncertainty-feature', 'schema-change', 'edge-change', 'cms-worker'];
const releaseClass = arg('release-class', 'standard');
if (!RELEASE_CLASSES.includes(releaseClass)) fail(`--release-class must be one of: ${RELEASE_CLASSES.join(', ')} (got "${releaseClass}")`);
const incidentId = arg('incident-id', '');
if (releaseClass === 'hotfix' && !incidentId) fail('--incident-id is required for release class hotfix');
const outRoot = resolve(root, arg('out', 'dist/delivery'));
const evidenceDir = arg('evidence-dir');
const out = join(outRoot, release);

const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts }).trim();
const tryRun = (cmd, args) => {
  try {
    return sh(cmd, args);
  } catch {
    return null;
  }
};
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const write = (rel, content) => {
  mkdirSync(join(out, rel, '..'), { recursive: true });
  writeFileSync(join(out, rel), content);
};
const copy = (src, rel) => {
  if (!existsSync(src)) return false;
  cpSync(src, join(out, rel), { recursive: true });
  return true;
};

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// k8s: copy the Kustomize tree, pin digests in both overlays, render if kubectl is available
copy(join(root, 'infra/k8s'), 'k8s');
// Both web slots point at the SAME repository (<registry>/web); only the digest differs (previous release vs new).
const imagesBlock = `
images:
  - {name: contactica-web-blue, newName: ${registry}/web, digest: "${prevWebDigest}"}
  - {name: contactica-web-green, newName: ${registry}/web, digest: "${webDigest}"}
  - {name: contactica-cms, newName: ${registry}/cms, digest: "${cmsDigest}"}
  - {name: contactica-lead-worker, newName: ${registry}/lead-worker, digest: "${workerDigest}"}
`;
for (const env of ['staging', 'production']) {
  const f = join(out, 'k8s/overlays', env, 'kustomization.yaml');
  const cur = readFileSync(f, 'utf8');
  const head = cur.replace(/\n(# Placeholder digests[^\n]*\n)?images:[\s\S]*$/, '');
  writeFileSync(f, head.trimEnd() + '\n' + imagesBlock);
}
let rendered = false;
if (tryRun('kubectl', ['version', '--client'])) {
  mkdirSync(join(out, 'k8s/rendered'), { recursive: true });
  for (const env of ['staging', 'production']) {
    writeFileSync(join(out, 'k8s/rendered', `${env}.yaml`), sh('kubectl', ['kustomize', join(out, 'k8s/overlays', env)]));
  }
  rendered = true;
}

// directus: schema snapshot and bootstrap reference
const snapshotCandidates = ['apps/cms/schema/snapshot.yaml', 'apps/cms/snapshot.yaml', 'apps/cms/schema/snapshot.yml'].map((p) => join(root, p));
const snapshot = snapshotCandidates.find(existsSync);
if (snapshot) copy(snapshot, 'directus/snapshot.yaml');
else write('directus/snapshot.yaml', '# PLACEHOLDER: apps/cms/schema/snapshot.yaml was not found when this package was built.\n');
if (!copy(join(root, 'apps/cms/scripts'), 'directus/bootstrap')) write('directus/bootstrap/README.md', 'Bootstrap scripts (permissions, policies, flows) were not found at build time.\n');
write(
  'directus/README.md',
  'Apply order: 1) `directus schema apply snapshot.yaml` (data model only). 2) Run the bootstrap script from `bootstrap/` through the Directus API (permissions, policies, flows). 3) Re-run `schema snapshot` and confirm the diff is empty.\n',
);

// flyway: full history (forward-only), new migrations are those after the previous release
const migrationsDir = join(root, 'db/leads/migrations');
const migrations = existsSync(migrationsDir)
  ? readdirSync(migrationsDir)
      .filter((f) => /^V\d+.*\.sql$/.test(f))
      .map((f) => ({ file: f, sha256: sha256(readFileSync(join(migrationsDir, f))) }))
  : [];
copy(migrationsDir, 'flyway/sql');
write(
  'flyway/flyway.conf.example',
  'flyway.url=jdbc:postgresql://<LEADS_DB_HOST>:5432/leads\nflyway.user=<MIGRATION_USER>\nflyway.password=<FROM_KEY_VAULT>\nflyway.locations=filesystem:sql\nflyway.validateOnMigrate=true\nflyway.cleanDisabled=true\n',
);

// smoke: the edge contract suite plus the redirect map it needs
copy(join(root, 'tests/edge-contract'), 'smoke');
for (const junk of ['node_modules', 'results', 'test-results', 'playwright-report']) rmSync(join(out, 'smoke', junk), { recursive: true, force: true });
copy(join(root, 'seo/redirect-map.csv'), 'smoke/redirect-map.csv');
write(
  'smoke/RUN.md',
  '# Running the smoke suite\n\n```bash\ncd smoke && npm install && npx playwright install chromium\n# green, before switching traffic:\nBASE_URL=https://<preview-hostname> EXPECT_ENV=nonprod npx playwright test\n# after the switch, through the edge:\nBASE_URL=https://<site-hostname> EXPECT_ENV=production npx playwright test\n```\n\nNo access to our repository is needed.\n',
);

// evidence index
const evidenceSections = ['tests', 'security', 'sbom', 'lighthouse', 'seo', 'staging-rehearsal'];
for (const s of evidenceSections) mkdirSync(join(out, 'evidence', s), { recursive: true });
if (evidenceDir && existsSync(evidenceDir)) cpSync(resolve(evidenceDir), join(out, 'evidence'), { recursive: true });
for (const s of evidenceSections) {
  const dir = join(out, 'evidence', s);
  if (readdirSync(dir).length === 0) writeFileSync(join(dir, 'PLACEHOLDER.txt'), `No ${s} evidence attached to this package.\n`);
}
write(
  'evidence/INDEX.md',
  `# Evidence index for ${release}\n\n| Folder | Content | Files |\n| --- | --- | --- |\n${evidenceSections
    .map((s) => `| ${s}/ | ${s} reports | ${readdirSync(join(out, 'evidence', s)).filter((f) => f !== 'PLACEHOLDER.txt').length} |`)
    .join('\n')}\n`,
);

// manifest
const gitSha = tryRun('git', ['-C', root, 'rev-parse', 'HEAD']) ?? 'unknown';
const manifest = {
  version: release,
  gitSha,
  builtAt: new Date().toISOString(),
  previousRelease,
  riskClass,
  release_class: releaseClass,
  incident_id: incidentId || null,
  images: {
    web: `${registry}/web@${webDigest}`,
    webPrevious: `${registry}/web@${prevWebDigest}`,
    cms: `${registry}/cms@${cmsDigest}`,
    leadWorker: `${registry}/lead-worker@${workerDigest}`,
  },
  flyway: { migrations },
  directus: { snapshot: snapshot ? relative(root, snapshot) : null },
  k8sRendered: rendered,
  tools: { node: process.version, kubectl: tryRun('kubectl', ['version', '--client', '-o', 'json']) ? 'available' : 'absent' },
};
write('release.json', JSON.stringify(manifest, null, 2) + '\n');

// ROLLBACK.md and RELEASE-NOTE.md from templates
const fill = (tpl) =>
  tpl
    .replaceAll('{{release}}', release)
    .replaceAll('{{previousRelease}}', previousRelease)
    .replaceAll('{{webDigest}}', webDigest)
    .replaceAll('{{prevWebDigest}}', prevWebDigest)
    .replaceAll('{{cmsDigest}}', cmsDigest)
    .replaceAll('{{workerDigest}}', workerDigest)
    .replaceAll('{{riskClass}}', riskClass)
    .replaceAll('{{releaseClass}}', releaseClass)
    .replaceAll('{{incidentId}}', incidentId || 'n/a')
    .replaceAll('{{gitSha}}', gitSha)
    .replaceAll('{{migrationCount}}', String(migrations.length));

const WEB_APP_STEPS = {
  standard: `## Application (seconds)
Release class: standard (blue/green single switch). Blue is still running during the observation window.
1. Switch the HTTPRoute backend back to blue (one change, seconds, no redeploy; see k8s/README.md for the patch command).
2. Run smoke/ against the site hostname and confirm it passes.`,
  'low-risk-patch': `## Application (minutes)
Release class: low-risk-patch (rolling update of the active color, maxUnavailable 0, maxSurge 25%). There is no idle copy of the previous version, so rollback is a rollout undo, minutes not seconds.
1. Undo the rollout of the active color: \`kubectl -n contactica rollout undo deploy/web-<active-color>\` (see k8s/README.md), then \`rollout status\` until ready.
2. If the undo does not restore service, re-point the active color to the previous digest in the previous package release.json and roll again.
3. Run smoke/ against the site hostname and confirm it passes.`,
  hotfix: `## Application (seconds)
Release class: hotfix (expedited blue/green, incident {{incidentId}}). The fix itself may be wrong, so blue is kept for the short observation window.
1. Switch the HTTPRoute backend back to blue (one change, seconds, no redeploy; see k8s/README.md). Emergency approval covers the switch back.
2. Run smoke/ against the site hostname and confirm it passes.`,
  'high-uncertainty-feature': `## Application and feature
Release class: high-uncertainty-feature. The release was deployed with the feature OFF (dark); exposure is progressive by flag: internal users, 5%, 25%, 100%.
1. Feature misbehaves: turn the flag OFF (no deploy, no provider step; flags/flags.yaml defines the off behavior). This is the first rollback.
2. The release as a whole is bad: switch the HTTPRoute backend back to blue (seconds) as in the standard class.`,
  'schema-change': `## Application (seconds)
Release class: schema-change (expand/contract across releases; each release is standard class).
1. Switch the HTTPRoute backend back to blue (seconds). The previous version is N-1 compatible with the expanded schema.
2. Never roll the schema back: fix forward with a new migration in a new package.`,
  'edge-change': `## Edge
Release class: edge-change (provider). Redeploy the previous known-good IaC version, wait for propagation (WAF up to about 20 minutes), re-run smoke/ and the edge contract tests. Detection mode first for WAF rules.`,
  'cms-worker': `## Application (minutes)
Release class: cms-worker (Kubernetes rolling update, platform default).
1. \`kubectl -n contactica rollout undo deploy/cms\` or \`deploy/lead-worker\`, then \`rollout status\`.
2. If needed, re-point the Deployment image to the digest in the previous package release.json.`,
};
const ROLLBACK = `# Rollback for {{release}}

Previous known-good package: {{previousRelease}}. Blue serves the previous web digest ({{prevWebDigest}}). Release class: {{releaseClass}}.

${WEB_APP_STEPS[releaseClass]}

For cms or lead-worker in any class: re-point the Deployment image to the digest in the previous package release.json, then wait for rollout.

## Database (no undo)
Flyway undo is not available. Migrations in this package are expand-only and the previous version is N-1 compatible, so rolling the application back needs no database action. If a migration itself is faulty: fix forward with a new migration in a new package.

## Directus
Re-apply the schema snapshot of the previous package. Permissions and flows: re-run the previous bootstrap.

## Edge
An edge change is a separate release. Redeploy the previous tagged known-good IaC, wait for propagation (up to about 20 minutes), re-run smoke/.
`;
const NOTE = `# Release {{release}}

## Summary
Risk class: {{riskClass}}. Release class: {{releaseClass}}. Source commit: {{gitSha}}. Previous release: {{previousRelease}}.

## Changes
TODO: fill from merged pull requests.

## Delivery package (image digests, migrations)
- web: ${registry}/web@{{webDigest}}
- cms: ${registry}/cms@{{cmsDigest}}
- lead-worker: ${registry}/lead-worker@{{workerDigest}}
- Flyway migrations in package: {{migrationCount}} (full history, forward-only)

## Approvals (who approved, when)
| Role | Name | Date |
| --- | --- | --- |
| Engineering lead | | |
| Provider | | |
| Client | | |

## Verification evidence
See evidence/INDEX.md.

## Rollback plan
See ROLLBACK.md.
`;
write('ROLLBACK.md', fill(ROLLBACK));
write('RELEASE-NOTE.md', fill(NOTE));

// checksums (SIGNATURES/ is written later by cosign in CI)
mkdirSync(join(out, 'SIGNATURES'), { recursive: true });
writeFileSync(join(out, 'SIGNATURES/README.md'), 'cosign signatures and attestations are added by the release workflow.\n');
const sums = walk(out)
  .map((f) => relative(out, f))
  .filter((f) => f !== 'SHA256SUMS')
  .sort()
  .map((f) => `${sha256(readFileSync(join(out, f)))}  ${f}`)
  .join('\n');
writeFileSync(join(out, 'SHA256SUMS'), sums + '\n');

console.log(`delivery package ready: ${relative(root, out)} (${sums.split('\n').length} files, k8s rendered: ${rendered})`);
