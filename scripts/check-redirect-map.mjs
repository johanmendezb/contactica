#!/usr/bin/env node
// Validates seo/redirect-map.csv. Zero dependencies.
// Usage: node scripts/check-redirect-map.mjs [--file seo/redirect-map.csv] [--base-url https://host]
// With --base-url every legacy path is requested (no redirect following) and must answer
// with exactly one hop: the mapped status and a Location equal to the target.
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const file = opt('--file', 'seo/redirect-map.csv');
const baseUrl = opt('--base-url', '');
const HEADER = ['legacy_path', 'target_path', 'status', 'site'];
const errors = [];
const err = (m) => errors.push(m);

const lines = readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.trim() !== '');
if (lines.length === 0) err('file is empty');
const header = (lines.shift() ?? '').split(',').map((s) => s.trim());
if (header.join(',') !== HEADER.join(',')) err(`header must be ${HEADER.join(',')}`);

const rows = [];
lines.forEach((line, i) => {
  const n = i + 2;
  const cols = line.split(',');
  if (cols.length !== 4) return err(`line ${n}: expected 4 columns, got ${cols.length}`);
  const [legacy, target, status, site] = cols.map((s) => s.trim());
  if (!legacy.startsWith('/')) err(`line ${n}: legacy_path must start with "/"`);
  if (!target.startsWith('/')) err(`line ${n}: target_path must start with "/"`);
  if (!['301', '308'].includes(status)) err(`line ${n}: status must be 301 or 308, got "${status}"`);
  if (!site) err(`line ${n}: site is empty`);
  if (legacy === target) err(`line ${n}: legacy equals target (loop)`);
  rows.push({ n, legacy, target, status, site });
});

const seen = new Map();
for (const r of rows) {
  const key = `${r.site}|${r.legacy}`;
  if (seen.has(key)) err(`line ${r.n}: duplicate source ${r.legacy} (first on line ${seen.get(key)})`);
  else seen.set(key, r.n);
}
const sources = new Map(rows.map((r) => [`${r.site}|${r.legacy}`, r]));
for (const r of rows) {
  const next = sources.get(`${r.site}|${r.target}`);
  if (next) {
    const loop = next.target === r.legacy ? ' (loop)' : '';
    err(`line ${r.n}: chain, target ${r.target} is itself a source (line ${next.n})${loop}`);
  }
}

if (errors.length === 0 && baseUrl) {
  for (const r of rows) {
    const url = new URL(r.legacy, baseUrl).toString();
    try {
      const res = await fetch(url, { redirect: 'manual' });
      const loc = res.headers.get('location') ?? '';
      const path = loc.startsWith('http') ? new URL(loc).pathname + new URL(loc).search : loc;
      if (String(res.status) !== r.status) err(`${r.legacy}: expected ${r.status}, got ${res.status}`);
      else if (path !== r.target) err(`${r.legacy}: expected Location ${r.target}, got ${loc}`);
      else {
        const hop2 = await fetch(new URL(loc, url).toString(), { redirect: 'manual' });
        if (hop2.status >= 300 && hop2.status < 400) err(`${r.legacy}: second hop detected (${hop2.status})`);
        else if (hop2.status !== 200) err(`${r.legacy}: target answered ${hop2.status}, expected 200`);
      }
    } catch (e) {
      err(`${r.legacy}: request failed (${e.message})`);
    }
  }
}

if (errors.length) {
  console.error(`redirect map: ${errors.length} error(s)`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`redirect map OK: ${rows.length} rows${baseUrl ? `, verified against ${baseUrl}` : ''}`);
