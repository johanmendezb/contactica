import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import type { NextConfig } from 'next';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../..');

interface Redirect {
  source: string;
  destination: string;
  statusCode: 301 | 308;
}

interface QueryRedirect {
  path: string;
  query: Record<string, string>;
  target: string;
  statusCode: 301 | 308;
}

/**
 * Legacy redirects come from /seo/redirect-map.csv at BUILD time (one hop, permanent).
 * Columns: legacy_path,target_path,status,site. Plain paths become next.config redirects (the trailing
 * slash variant matches too, see skipTrailingSlashRedirect). A legacy URL identified by its query string
 * ("/?p=123") cannot be expressed as a config redirect without leaking the query into the target, so
 * those rows go to src/proxy.ts through the LEGACY_QUERY_REDIRECTS env value.
 */
function loadMap(): { plain: Redirect[]; query: QueryRedirect[] } {
  const file = [process.env.REDIRECT_MAP, resolve(repoRoot, 'seo/redirect-map.csv'), resolve(here, 'seo/redirect-map.csv')].find(
    (p): p is string => Boolean(p) && existsSync(p as string),
  );
  const plain: Redirect[] = [];
  const query: QueryRedirect[] = [];
  if (!file) return { plain, query };
  const siteId = process.env.SITE_ID ?? 'main';
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/).slice(1)) {
    if (!line.trim()) continue;
    const [legacy, target, status, site] = line.split(',').map((s) => s.trim());
    if (!legacy || !target || (site && site !== siteId)) continue;
    const statusCode = status === '308' ? 308 : 301;
    const [path = '/', qs] = legacy.split('?') as [string, string | undefined];
    if (qs) query.push({ path, query: Object.fromEntries(new URLSearchParams(qs)), target, statusCode });
    else plain.push({ source: path.length > 1 ? path.replace(/\/$/, '') : path, destination: target, statusCode });
  }
  return { plain, query };
}

const legacyMap = loadMap();

const gtm = 'https://www.googletagmanager.com';
const ga = 'https://*.google-analytics.com https://*.analytics.google.com';
// Static HTML cannot carry a per-request nonce, so first-party inline scripts need 'unsafe-inline'
// (documented deviation in SPEC-web-slice). Everything else is an allowlist.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'production' ? '' : " 'unsafe-eval'"} ${gtm}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: ${gtm} ${ga}`,
  `connect-src 'self' ${gtm} ${ga}`,
  `frame-src ${gtm}`,
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: repoRoot,
  poweredByHeader: false,
  reactStrictMode: true,
  // One id per release: assets and cache keys of blue and green never mix (NEXT_DEPLOYMENT_ID).
  deploymentId: process.env.NEXT_DEPLOYMENT_ID || undefined,
  // Shared cache for ISR pages and fetch results. Falls back to a process-local map without REDIS_URL.
  cacheHandler: resolve(here, 'cache-handler.cjs'),
  cacheMaxMemorySize: 0,
  skipTrailingSlashRedirect: true,
  env: { LEGACY_QUERY_REDIRECTS: JSON.stringify(legacyMap.query) },
  async redirects() {
    return legacyMap.plain;
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
