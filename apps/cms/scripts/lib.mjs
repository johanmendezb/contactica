// Shared helpers for the CMS scripts: .env loading and a tiny Directus REST client (no SDK needed).
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

/** Loads .env (or .env.example as a fallback) without overriding variables already set. */
export function loadEnv() {
  for (const name of ['.env', '.env.example']) {
    const file = join(ROOT, name);
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
    }
    break;
  }
  return process.env;
}

export const repoRoot = ROOT;

export async function connect() {
  const env = loadEnv();
  const base = (env.DIRECTUS_URL ?? 'http://localhost:8055').replace(/\/$/, '');
  let login;
  for (let attempt = 0; attempt < 8; attempt++) {
    login = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: env.DIRECTUS_ADMIN_EMAIL, password: env.DIRECTUS_ADMIN_PASSWORD }),
    });
    if (login.status !== 429) break;
    await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
  }
  if (!login.ok) throw new Error(`Directus login failed: ${login.status} ${await login.text()}`);
  const token = (await login.json()).data.access_token;

  async function api(method, path, body) {
    let res;
    // Directus rate limits to 50 requests per second by default: back off on 429 and retry.
    for (let attempt = 0; attempt < 8; attempt++) {
      res = await fetch(`${base}${path}`, {
        method,
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'cache-control': 'no-cache' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (res.status !== 429) break;
      await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
    }
    if (res.status === 204) return null;
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text.slice(0, 600)}`);
    const json = text ? JSON.parse(text) : {};
    return json.data ?? json;
  }

  return {
    env,
    base,
    api,
    get: (p) => api('GET', p),
    post: (p, b) => api('POST', p, b),
    patch: (p, b) => api('PATCH', p, b),
    del: (p) => api('DELETE', p),
  };
}

/** GET with a filter on one field, returns the first match or null. */
export async function findOne(d, collection, filter, extra = '') {
  const q = encodeURIComponent(JSON.stringify(filter));
  const rows = await d.get(`/items/${collection}?filter=${q}&limit=1${extra}`);
  return rows[0] ?? null;
}

export async function waitForDirectus(base, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(`${base}/server/ping`);
      if (r.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error('Directus did not become ready');
}
