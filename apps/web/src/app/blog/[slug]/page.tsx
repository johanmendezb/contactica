import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { getArticleBySlug, listArticles } from '@/lib/content';
import { log } from '@/lib/log';
import { sanitizeRichText, toPlainText } from '@/lib/sanitize';
import { articleJsonLd, buildMetadata } from '@/lib/seo';

export const dynamicParams = true;
type Params = Promise<{ slug: string }>;

export async function generateStaticParams() {
  try {
    return (await listArticles()).map((a) => ({ slug: a.slug }));
  } catch (err) {
    log('warn', 'static_params_skipped', { route: 'blog', error: (err as Error).name });
    return [];
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const a = await getArticleBySlug(slug);
  if (!a) return {};
  return buildMetadata(a.seo, `/blog/${slug}`, { title: a.title, description: a.excerpt ? toPlainText(a.excerpt) : undefined });
}

export default async function ArticlePage({ params }: { params: Params }) {
  const { slug } = await params;
  const a = await getArticleBySlug(slug);
  if (!a) notFound();
  return (
    <article>
      <h1>{a.title}</h1>
      <p className="meta">
        {a.author?.name ? `${a.author.name} · ` : ''}
        {a.published_at ? <time dateTime={a.published_at}>{new Date(a.published_at).toLocaleDateString('es-ES')}</time> : null}
      </p>
      <div className="prose" dangerouslySetInnerHTML={{ __html: sanitizeRichText(a.body) }} />
      <JsonLd data={articleJsonLd(a)} />
    </article>
  );
}
