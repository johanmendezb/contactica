#!/usr/bin/env node
// Local toggle UX for feature flags (ADR-0014): writes the Redis override read by RegistryRedisProvider.
//   pnpm flags:set <key> on|off|default      pnpm flags:list
// Local only: production flags are toggled in Azure App Configuration by the on-call role, never from a laptop.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parse } from 'yaml';

const root = resolve(import.meta.dirname, '..');
const envFile = join(root, '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}
const registry = new Map(parse(readFileSync(join(root, 'flags/flags.yaml'), 'utf8')).flags.map((f) => [f.key, f]));
const KEY = 'flags:overrides';
const redis = (...a) =>
  execFileSync('docker', ['compose', 'exec', '-T', 'redis', 'redis-cli', ...a], { cwd: root, encoding: 'utf8' }).trim();

function overrides() {
  const out = {};
  const lines = redis('HGETALL', KEY).split('\n').filter(Boolean);
  for (let i = 0; i + 1 < lines.length; i += 2) out[lines[i]] = lines[i + 1];
  return out;
}

const [cmd, key, value] = process.argv.slice(2);
if (cmd === 'list') {
  const o = overrides();
  console.log('key'.padEnd(22) + 'default'.padEnd(9) + 'override'.padEnd(10) + 'effective  type');
  for (const f of registry.values()) {
    const ov = o[f.key];
    const eff = ov === 'on' ? 'ON' : ov === 'off' ? 'OFF' : f.default ? 'ON' : 'OFF';
    console.log(f.key.padEnd(22) + (f.default ? 'on' : 'off').padEnd(9) + (ov ?? '-').padEnd(10) + eff.padEnd(11) + f.type);
  }
} else if (cmd === 'set' && registry.has(key) && ['on', 'off', 'default'].includes(value)) {
  if (value === 'default') redis('HDEL', KEY, key);
  else redis('HSET', KEY, key, value);
  console.log(`${key} -> ${value} (effective within about 1 second, no restart)`);
  const f = registry.get(key);
  if (f.affects_cache) {
    // Revalidate the cached pages that depend on this flag (the same call App Configuration events make in production).
    const base = `http://localhost:${process.env.WEB_HOST_PORT ?? 3000}`;
    try {
      const res = await fetch(`${base}/api/flags/changed`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-revalidate-secret': process.env.REVALIDATE_SECRET ?? 'local-revalidate-secret' },
        body: JSON.stringify({ key }),
      });
      console.log(`cache revalidation: HTTP ${res.status}`);
    } catch {
      console.log('cache revalidation skipped: web is not reachable');
    }
  }
} else {
  console.error('usage: pnpm flags:set <key> on|off|default | pnpm flags:list');
  console.error(`keys: ${[...registry.keys()].join(', ')}`);
  process.exit(2);
}
