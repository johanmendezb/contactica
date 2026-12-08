import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

interface QueryRedirect {
  path: string;
  query: Record<string, string>;
  target: string;
  statusCode: 301 | 308;
}

// Inlined at build from seo/redirect-map.csv (rows whose legacy URL is identified by a query string).
const queryRedirects: QueryRedirect[] = JSON.parse(process.env.LEGACY_QUERY_REDIRECTS ?? '[]') as QueryRedirect[];

/**
 * Light by design:
 *  1. legacy query-string URLs ("/?p=123") get one permanent hop to the target, query dropped;
 *  2. every non-production environment answers X-Robots-Tag noindex, decided per request from SITE_ENV
 *     (static pages cannot know the environment at build time).
 */
export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  if (searchParams.size > 0) {
    const hit = queryRedirects.find((r) => r.path === pathname && Object.entries(r.query).every(([k, v]) => searchParams.get(k) === v));
    if (hit) return NextResponse.redirect(new URL(hit.target, request.url), hit.statusCode);
  }
  const res = NextResponse.next();
  if ((process.env.SITE_ENV ?? 'development') !== 'production' || process.env.NOINDEX === 'true') {
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
