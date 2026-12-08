import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FormSection } from '@/components/blocks/async';
import { JsonLd } from '@/components/JsonLd';
import { getFormById, getProductBySlug, listProductSlugs } from '@/lib/content';
import { log } from '@/lib/log';
import { sanitizeRichText, toPlainText } from '@/lib/sanitize';
import { buildMetadata, productJsonLd } from '@/lib/seo';

export const dynamicParams = true;
type Params = Promise<{ slug: string }>;

export async function generateStaticParams() {
  try {
    return (await listProductSlugs()).map((p) => ({ slug: p.slug }));
  } catch (err) {
    log('warn', 'static_params_skipped', { route: 'productos', error: (err as Error).name });
    return [];
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) return {};
  return buildMetadata(p.seo, `/productos/${slug}`, { title: p.name, description: toPlainText(p.summary) });
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) notFound();
  const form = p.primary_form ? await getFormById(p.primary_form) : null;
  const disclaimers = (p.disclaimers ?? []).map((d) => d.disclaimers_id?.body).filter((b): b is string => Boolean(b));
  return (
    <article>
      <h1>{p.name}</h1>
      <p className="lead">{p.summary}</p>
      <div className="prose" dangerouslySetInnerHTML={{ __html: sanitizeRichText(p.body) }} />
      {p.eligibility ? (
        <section>
          <h2>Quién puede contratarlo</h2>
          <div className="prose" dangerouslySetInnerHTML={{ __html: sanitizeRichText(p.eligibility) }} />
        </section>
      ) : null}
      {form ? <FormSection form={form} heading={`Solicita ${p.name}`} successMessage={form.success_message ?? null} /> : null}
      {disclaimers.map((html, i) => (
        <aside key={i} className="meta" dangerouslySetInnerHTML={{ __html: sanitizeRichText(html) }} />
      ))}
      <JsonLd data={productJsonLd(p)} />
    </article>
  );
}
