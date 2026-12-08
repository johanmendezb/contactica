import type { MetadataRoute } from 'next';
import { listArticles, listPagePaths, listProductSlugs } from '@/lib/content';
import { log } from '@/lib/log';
import { absoluteUrl } from '@/lib/seo';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  try {
    const [pages, products, articles] = await Promise.all([listPagePaths(), listProductSlugs(), listArticles()]);
    return [
      ...pages.map((p) => ({ url: absoluteUrl(p) })),
      { url: absoluteUrl('/blog') },
      ...products.map((p) => ({ url: absoluteUrl(`/productos/${p.slug}`), lastModified: p.date_updated ?? undefined })),
      ...articles.map((a) => ({ url: absoluteUrl(`/blog/${a.slug}`), lastModified: a.date_updated ?? a.published_at ?? undefined })),
    ];
  } catch (err) {
    log('warn', 'sitemap_without_cms', { error: (err as Error).name });
    return [{ url: absoluteUrl('/') }];
  }
}
