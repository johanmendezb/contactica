#!/usr/bin/env node
// CI gate for feature flags (ADR-0014). Validates flags/flags.yaml and cross-checks it with the code.
// Rules: schema valid, unique kebab-case keys, off_behavior present, release flags expire (max 60 days, not
// in the past), every flag referenced in code exists in the registry, and every registered flag is used in code.
// Usage: node scripts/check-flags.mjs [--registry path] [--src dir ...]   (FLAGS_TODAY=YYYY-MM-DD overrides today)
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { parse } from 'yaml';

const root = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const registryPath = resolve(opt('--registry', join(root, 'flags/flags.yaml')));
const srcDirs = args.some((a) => a === '--src')
  ? args.flatMap((a, i) => (args[i - 1] === '--src' ? [resolve(a)] : []))
  : [join(root, 'apps'), join(root, 'packages')];
const today = new Date(`${process.env.FLAGS_TODAY ?? new Date().toISOString().slice(0, 10)}T00:00:00Z`);

const TYPES = ['release', 'ops-kill-switch', 'experiment', 'permission'];
const KEY = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RELEASE_DAYS = 60;
const errors = [];
const err = (flag, msg) => errors.push(`${flag}: ${msg}`);

const doc = parse(readFileSync(registryPath, 'utf8'));
const flags = Array.isArray(doc?.flags) ? doc.flags : [];
if (!Array.isArray(doc?.flags)) errors.push('registry: top-level "flags" list is missing');

const seen = new Set();
const asDate = (v) => (v instanceof Date ? v : DATE.test(String(v)) ? new Date(`${v}T00:00:00Z`) : null);
const str = (v) => typeof v === 'string' && v.trim().length > 0;

for (const f of flags) {
  const k = f?.key ?? '(no key)';
  if (!str(f?.key) || !KEY.test(f.key)) err(k, 'key must be kebab-case');
  if (seen.has(f?.key)) err(k, 'duplicate key');
  seen.add(f?.key);
  if (!TYPES.includes(f?.type)) err(k, `type must be one of ${TYPES.join(', ')}`);
  if (!str(f?.owner)) err(k, 'owner is required');
  if (!str(f?.description)) err(k, 'description is required');
  if (typeof f?.default !== 'boolean') err(k, 'default must be true or false');
  if (!str(f?.off_behavior)) err(k, 'off_behavior is required (what happens when the flag is OFF in production)');
  const sh = f?.needs_special_handling;
  if (typeof sh?.required !== 'boolean') err(k, 'needs_special_handling.required must be a boolean');
  else if (sh.required && !str(sh.notes)) err(k, 'needs_special_handling.notes is required when required is true');
  if (typeof f?.affects_cache !== 'boolean') err(k, 'affects_cache must be a boolean');
  else if (f.affects_cache && !(Array.isArray(f.cache_tags) && f.cache_tags.length > 0)) err(k, 'cache_tags must list the tags to revalidate when affects_cache is true');
  const created = asDate(f?.created);
  if (!created) err(k, 'created must be YYYY-MM-DD');
  if (!('removal_ticket' in (f ?? {}))) err(k, 'removal_ticket must be present (null or a ticket id)');
  const expires = f?.expires === null || f?.expires === undefined ? null : asDate(f.expires);
  if (f?.expires && !expires) err(k, 'expires must be YYYY-MM-DD or null');
  if (f?.type === 'release') {
    if (!expires) err(k, 'release flags must have an expires date');
    else if (created && (expires - created) / 86_400_000 > MAX_RELEASE_DAYS) err(k, `release flags live at most ${MAX_RELEASE_DAYS} days (expires too late)`);
    if (!str(f?.removal_ticket)) err(k, 'release flags need a removal_ticket (TICKET-TBD is accepted until it is filed)');
  }
  if (expires && expires < today) err(k, `expired on ${expires.toISOString().slice(0, 10)}: remove the flag and its code path`);
}

// Flags referenced in code: isEnabled('key') or flagEnabled('key') in non-test source files.
function walk(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of entries) {
    if (['node_modules', 'dist', '.next', 'test', 'tests', 'e2e', 'test-results'].includes(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|mts|js|mjs)$/.test(name) && !/\.d\.ts$|\.test\./.test(name)) out.push(p);
  }
  return out;
}
const used = new Map();
for (const dir of srcDirs) {
  for (const file of walk(dir)) {
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(/\b(?:isEnabled|flagEnabled)\(\s*['"]([^'"]+)['"]/g)) {
      if (!used.has(m[1])) used.set(m[1], relative(root, file));
    }
  }
}
for (const [key, file] of used) if (!seen.has(key)) err(key, `used in ${file} but missing from the registry`);
for (const key of seen) if (key && !used.has(key)) err(key, 'registered but never referenced in code (remove it or wire it)');

if (errors.length) {
  console.error(`check-flags: ${errors.length} error(s)`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`check-flags: ok (${flags.length} flags, ${used.size} referenced in code)`);
