import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));

/** production or nonprod. Drives robots and header expectations. */
export const EXPECT_ENV = (process.env.EXPECT_ENV ?? 'nonprod') as 'production' | 'nonprod';

export interface CriticalRoute {
  path: string;
  titleIncludes: RegExp;
}

/** Expected content markers. Override with CRITICAL_ROUTES_JSON when a site differs. */
export const CRITICAL_ROUTES: CriticalRoute[] = process.env.CRITICAL_ROUTES_JSON
  ? (JSON.parse(process.env.CRITICAL_ROUTES_JSON) as { path: string; titleIncludes: string }[]).map((r) => ({
      path: r.path,
      titleIncludes: new RegExp(r.titleIncludes, 'i'),
    }))
  : [
      { path: '/', titleIncludes: /./ },
      { path: '/productos/seguro-auto', titleIncludes: /seguro.*auto/i },
      { path: '/blog', titleIncludes: /./ },
      { path: '/contacto', titleIncludes: /./ },
    ];

export interface RedirectRow {
  legacy: string;
  target: string;
  status: number;
}

/** Reads the redirect map from REDIRECT_MAP, a copy next to this suite (delivery package), or the repo seo/ folder. */
export function loadRedirects(): RedirectRow[] {
  const candidates = [process.env.REDIRECT_MAP, resolve(here, '../redirect-map.csv'), resolve(here, '../../../seo/redirect-map.csv')].filter(
    (p): p is string => Boolean(p),
  );
  const file = candidates.find((p) => existsSync(p));
  if (!file) return [];
  return readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .slice(1)
    .filter((l) => l.trim())
    .map((l) => {
      const [legacy, target, status] = l.split(',');
      return { legacy: legacy.trim(), target: target.trim(), status: Number(status) };
    });
}
