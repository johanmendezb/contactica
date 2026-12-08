#!/usr/bin/env node
// Zero-dependency docs validator. Usage: node scripts/docs-check.mjs [--write-index]
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, relative, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = join(ROOT, 'docs');
const REQUIRED = ['id', 'type', 'title', 'status', 'confidence', 'sources', 'verified_at', 'updated', 'related'];
const ALLOWED = {
  type: ['meta', 'product', 'domain', 'team', 'architecture', 'data', 'spec', 'operations', 'quality', 'decision', 'state', 'research'],
  status: ['draft', 'current', 'superseded'],
  confidence: ['verified-source', 'verified-code', 'proposed', 'assumption'],
};
const EM_DASH = String.fromCharCode(0x2014);
const writeIndex = process.argv.includes('--write-index');

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.md') ? [p] : [];
  });
}

function parseValue(v) {
  v = v.trim();
  if (v.startsWith('[') && v.endsWith(']')) {
    const inner = v.slice(1, -1).trim();
    return inner === '' ? [] : inner.split(',').map((s) => s.trim().replace(/^["']|["']$/g, ''));
  }
  return v.replace(/\s+#.*$/, '').replace(/^["']|["']$/g, '');
}

function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const k = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (k) fm[k[1]] = parseValue(k[2]);
  }
  return fm;
}

const errors = [];
const warnings = [];
const docs = [];
const ids = new Map();

for (const file of walk(DOCS).sort()) {
  const rel = relative(ROOT, file).split(sep).join('/');
  const text = readFileSync(file, 'utf8');
  const fm = parseFrontmatter(text);
  if (!fm) { errors.push(`${rel}: missing frontmatter`); continue; }
  for (const k of REQUIRED) if (!(k in fm)) errors.push(`${rel}: missing key "${k}"`);
  for (const [k, vals] of Object.entries(ALLOWED)) {
    if (fm[k] !== undefined && !vals.includes(fm[k])) errors.push(`${rel}: invalid ${k} "${fm[k]}"`);
  }
  if (fm.updated !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(fm.updated)) errors.push(`${rel}: updated must be YYYY-MM-DD`);
  if (fm.id) {
    if (ids.has(fm.id)) errors.push(`${rel}: duplicate id "${fm.id}" (also ${ids.get(fm.id)})`);
    else ids.set(fm.id, rel);
  }
  docs.push({ rel, fm, text });
}

for (const d of docs) {
  const rel = Array.isArray(d.fm.related) ? d.fm.related : [];
  for (const r of rel) if (!ids.has(r)) warnings.push(`${d.rel}: related id "${r}" not found`);
}

const emFiles = [...docs.map((d) => d.rel), 'AGENTS.md', 'README.md'];
for (const f of emFiles) {
  const p = join(ROOT, f);
  if (existsSync(p) && readFileSync(p, 'utf8').includes(EM_DASH)) errors.push(`${f}: contains em dash (U+2014)`);
}

function countBy(fn) {
  const m = new Map();
  for (const d of docs) m.set(fn(d), (m.get(fn(d)) || 0) + 1);
  return [...m.entries()].sort();
}
const folderOf = (d) => d.rel.split('/')[1] && d.rel.split('/').length > 2 ? d.rel.split('/')[1] : '(root)';

if (writeIndex) {
  const readme = join(DOCS, 'README.md');
  let t = readFileSync(readme, 'utf8');
  const a = '<!-- index:start -->', b = '<!-- index:end -->';
  if (!t.includes(a) || !t.includes(b)) { console.error('index markers missing in docs/README.md'); process.exit(1); }
  const lines = [a, '', `Total documents: ${docs.length}`, '', '| Folder | Docs |', '| --- | --- |'];
  for (const [f, n] of countBy(folderOf)) lines.push(f === '(root)' ? `| (root) | ${n} |` : `| [${f}](${f}/README.md) | ${n} |`);
  lines.push('', '| Status | Docs |', '| --- | --- |');
  for (const [s, n] of countBy((d) => d.fm.status || 'unknown')) lines.push(`| ${s} | ${n} |`);
  lines.push('', '| Id | Title | Status | Path |', '| --- | --- | --- | --- |');
  for (const d of docs) {
    const p = d.rel.replace(/^docs\//, '');
    lines.push(`| ${d.fm.id} | ${String(d.fm.title).replace(/\|/g, '/')} | ${d.fm.status} | [${p}](${p}) |`);
  }
  lines.push('', b);
  const s = t.indexOf(a), e = t.indexOf(b) + b.length;
  writeFileSync(readme, t.slice(0, s) + lines.join('\n') + t.slice(e));
  console.log(`index written (${docs.length} docs)`);
}

console.log('\nFolder'.padEnd(20) + 'Docs');
for (const [f, n] of countBy(folderOf)) console.log(f.padEnd(19) + ' ' + n);
for (const w of warnings) console.log('WARN  ' + w);
for (const e of errors) console.log('ERROR ' + e);
console.log(`\ndocs:check: ${docs.length} docs, ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
