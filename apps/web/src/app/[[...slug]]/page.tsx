import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FormSection } from '@/components/blocks/async';
import { getFormBySlug, getPageByPath, listPagePaths } from '@/lib/content';
import { log } from '@/lib/log';
import { PageView } from '@/lib/render-page';
import { buildMetadata } from '@/lib/seo';

// Pages are ISR: prebuilt when the CMS is reachable at build, otherwise rendered on the first request.
export const dynamicParams = true;

type Params = Promise<{ slug?: string[] }>;
const toPath = (slug?: string[]) => (slug && slug.length ? `/${slug.join('/')}` : '/');

export async function generateStaticParams() {
  try {
    const paths = await listPagePaths();
    return paths.map((p) => ({ slug: p === '/' ? [] : p.slice(1).split('/') }));
  } catch (err) {
    log('warn', 'static_params_skipped', { route: 'pages', error: (err as Error).name });
    return [];
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const path = toPath((await params).slug);
  const page = await getPageByPath(path);
  if (page) return buildMetadata(page.seo, path, { title: page.title });
  const form = path.split('/').length === 2 ? await getFormBySlug(path.slice(1)) : null;
  return form ? buildMetadata(null, path, { title: form.name ?? 'Contacto' }) : {};
}

export default async function CatchAllPage({ params }: { params: Params }) {
  const path = toPath((await params).slug);
  const page = await getPageByPath(path);
  if (page) return <PageView page={page} />;

  // A form can own a public path (for example /contacto) when no CMS page claims it.
  const form = path.split('/').length === 2 ? await getFormBySlug(path.slice(1)) : null;
  if (form) {
    return (
      <>
        <h1>{form.name}</h1>
        <FormSection form={form} heading={null} successMessage={form.success_message ?? null} />
      </>
    );
  }
  notFound();
}
