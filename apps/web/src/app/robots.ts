import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';

// Read per request: one image serves every environment, SITE_ENV decides.
export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  if (!env.isProduction()) return { rules: [{ userAgent: '*', disallow: '/' }] };
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/'] }],
    sitemap: `${env.siteUrl()}/sitemap.xml`,
  };
}
