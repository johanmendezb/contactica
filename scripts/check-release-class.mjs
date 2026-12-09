#!/usr/bin/env node
// Validates the declared release class against the git diff (docs/70-operations/release-process.md).
// Node only, no dependencies. Exits 1 on a violation.
// Usage:
//   node scripts/check-release-class.mjs --base origin/main [--head HEAD] [--class low-risk-patch] [--incident-id INC-123]
//   node scripts/check-release-class.mjs --files-from changed.txt --class low-risk-patch   (offline, one path per line)
// The class comes from --class, else from the release-class:<name> label in RELEASE_LABELS (comma separated),
// else from RELEASE_CLASS, else "standard". The incident id comes from --incident-id, else from an incident:<id> label.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

export const CLASSES = ['standard', 'low-risk-patch', 'hotfix', 'high-uncertainty-feature', 'schema-change', 'edge-change', 'cms-worker'];

// Paths a low-risk-patch must never touch: schema, flags, CMS snapshot, API and lead contracts.
export const SENSITIVE = [
  [/^db\/leads\/migrations\//, 'Flyway migration'],
  [/^flags\/flags\.yaml$/, 'flag registry (flags/flags.yaml)'],
  [/^apps\/cms\/schema\//, 'Directus schema snapshot'],
  [/^apps\/cms\/snapshot\.ya?ml$/, 'Directus schema snapshot'],
  [/^packages\/lead-contract\//, 'lead contract'],
  [/^tests\/edge-contract\//, 'edge contract tests'],
  [/^apps\/web\/(src\/)?app\/api\//, 'API route (contract)'],
  [/^infra\//, 'infrastructure manifests'],
];

const argv = process.argv.slice(2);
const arg = (n, d) => {
  const i = argv.indexOf(`--${n}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d;
};
const labels = (process.env.RELEASE_LABELS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const fromLabel = (p) => labels.find((l) => l.startsWith(p))?.slice(p.length);
const cls = arg('class') ?? fromLabel('release-class:') ?? process.env.RELEASE_CLASS ?? 'standard';
const incident = arg('incident-id') ?? fromLabel('incident:') ?? process.env.INCIDENT_ID ?? '';
const errors = [];

if (!CLASSES.includes(cls)) {
  console.error(`check-release-class: unknown class "${cls}". Allowed: ${CLASSES.join(', ')}`);
  process.exit(1);
}

let files;
const filesFrom = arg('files-from');
if (filesFrom) files = readFileSync(filesFrom, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean);
else {
  const base = arg('base', 'origin/main');
  const head = arg('head', 'HEAD');
  try {
    files = execFileSync('git', ['diff', '--name-only', `${base}...${head}`], { encoding: 'utf8' }).split('\n').filter(Boolean);
  } catch (e) {
    console.error(`check-release-class: cannot diff ${base}...${head}: ${e.message.split('\n')[0]}`);
    process.exit(1);
  }
}

if (cls === 'low-risk-patch') {
  for (const f of files) for (const [re, what] of SENSITIVE) if (re.test(f)) errors.push(`low-risk-patch rejected: ${f} is a ${what}; declare "standard" (or schema-change)`);
}
if (cls === 'hotfix' && !/^[A-Za-z0-9._-]{3,}$/.test(incident)) errors.push('hotfix requires an incident id (--incident-id or an incident:<id> label)');
if (cls === 'schema-change' && !files.some((f) => /^(db\/leads\/migrations\/|apps\/cms\/schema\/)/.test(f))) {
  errors.push('schema-change declared but no migration or Directus snapshot changed; declare "standard"');
}
if (cls === 'high-uncertainty-feature' && !files.includes('flags/flags.yaml')) errors.push('high-uncertainty-feature needs a flag: flags/flags.yaml must change in this diff (feature ships dark)');

if (errors.length) {
  for (const e of errors) console.error(`check-release-class: ${e}`);
  process.exit(1);
}
console.log(`check-release-class: ok (class ${cls}, ${files.length} changed files)`);
