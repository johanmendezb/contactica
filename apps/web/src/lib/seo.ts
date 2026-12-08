import type { Metadata } from 'next';
import { env } from './env';
import { toPlainText } from './sanitize';
import type { Article, Block, FaqItem, Product, SeoMetadata } from './types';

export function absoluteUrl(path: string): string {
  return new URL(path, `${env.siteUrl()}/`).toString();
}

/** Metadata from a seo_metadata row, with a self-referencing absolute canonical when none is set. */
export function buildMetadata(seo: SeoMetadata | null, path: string, fallback: { title: string; description?: string }): Metadata {
  const title = seo?.title || fallback.title;
  const description = seo?.description || fallback.description;
  const robots =
    seo?.robots === 'noindex_follow' ? { index: false, follow: true } : seo?.robots === 'noindex_nofollow' ? { index: false, follow: false } : undefined;
  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(seo?.canonical || path) },
    ...(robots ? { robots } : {}),
    openGraph: { title, description, url: absoluteUrl(path), type: 'website', locale: 'es_ES' },
  };
}

export function organizationJsonLd(name: string) {
  return { '@context': 'https://schema.org', '@type': 'Organization', name, url: env.siteUrl() };
}

export function productJsonLd(p: Product) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FinancialProduct',
    name: p.name,
    description: toPlainText(p.summary),
    url: absoluteUrl(`/productos/${p.slug}`),
    category: p.category?.name,
    provider: { '@type': 'Organization', name: env.siteId(), url: env.siteUrl() },
  };
}

export function articleJsonLd(a: Article) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: a.title,
    description: a.excerpt ? toPlainText(a.excerpt) : undefined,
    datePublished: a.published_at ?? undefined,
    dateModified: a.date_updated ?? a.published_at ?? undefined,
    author: a.author ? { '@type': 'Person', name: a.author.name } : undefined,
    mainEntityOfPage: absoluteUrl(`/blog/${a.slug}`),
  };
}

/** FAQPage JSON-LD from every faq block that asks for it (emit_json_ld defaults to true). Null when none. */
export function faqJsonLd(blocks: Block[]) {
  const entries = blocks
    .filter((b) => b.collection === 'block_faq' && b.item && (b.item as unknown as FaqItem).emit_json_ld !== false)
    .flatMap((b) => (b.item as unknown as FaqItem).items ?? []);
  if (entries.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: entries.map((e) => ({
      '@type': 'Question',
      name: e.question,
      acceptedAnswer: { '@type': 'Answer', text: toPlainText(e.answer) },
    })),
  };
}
