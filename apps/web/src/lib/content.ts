import { z } from 'zod';
import { FormDefinition } from '@contactica/lead-contract';
import { DirectusError, isDraft, publishedFilter, readItems, siteFilter } from './directus';
import { env } from './env';
import { log } from './log';
import type { Article, NavItem, Page, Product, SiteSettings } from './types';

type Filter = Record<string, unknown>;

async function scope(extra?: Filter) {
  const draft = await isDraft();
  return { draft, filter: draft ? siteFilter(extra) : publishedFilter(extra) };
}

/** Runs a read; while `next build` has no CMS, returns the fallback instead of failing the image build. */
async function tolerant<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (env.isBuildPhase() && err instanceof DirectusError) return fallback;
    throw err;
  }
}

const PAGE_FIELDS = ['id', 'slug', 'title', 'path', 'date_updated', 'seo.*', 'blocks.id', 'blocks.collection', 'blocks.sort', 'blocks.item.*'];

export async function getPageByPath(path: string): Promise<Page | null> {
  const { draft, filter } = await scope({ path: { _eq: path } });
  const rows = await readItems<Page>('pages', { filter, fields: PAGE_FIELDS, limit: 1 }, { tags: ['pages', `page:${path}`, ...(path === '/' ? ['home'] : [])] }, draft);
  const page = rows[0];
  if (!page) return null;
  page.blocks = [...(page.blocks ?? [])].sort((a, b) => a.sort - b.sort);
  return page;
}

export async function listPagePaths(): Promise<string[]> {
  const rows = await readItems<{ path: string | null }>('pages', { filter: publishedFilter(), fields: ['path'] }, { tags: ['pages'] });
  return rows.map((r) => r.path).filter((p): p is string => Boolean(p));
}

const PRODUCT_FIELDS = ['id', 'slug', 'name', 'summary', 'body', 'eligibility', 'primary_form', 'date_updated', 'seo.*', 'category.name', 'category.slug', 'disclaimers.disclaimers_id.body'];

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const { draft, filter } = await scope({ slug: { _eq: slug } });
  const rows = await readItems<Product>('financial_products', { filter, fields: PRODUCT_FIELDS, limit: 1 }, { tags: ['financial_products', `product:${slug}`] }, draft);
  return rows[0] ?? null;
}

export async function getProductById(id: string): Promise<Product | null> {
  const { draft, filter } = await scope({ id: { _eq: id } });
  const rows = await readItems<Product>('financial_products', { filter, fields: PRODUCT_FIELDS, limit: 1 }, { tags: ['financial_products'] }, draft);
  return rows[0] ?? null;
}

export async function listProductSlugs(): Promise<{ slug: string; date_updated: string | null }[]> {
  return readItems('financial_products', { filter: publishedFilter(), fields: ['slug', 'date_updated'] }, { tags: ['financial_products'] });
}

const ARTICLE_FIELDS = ['id', 'slug', 'title', 'excerpt', 'body', 'tags', 'published_at', 'date_updated', 'seo.*', 'author.name', 'category.name', 'category.slug'];

export async function getArticleBySlug(slug: string): Promise<Article | null> {
  const { draft, filter } = await scope({ slug: { _eq: slug } });
  const rows = await readItems<Article>('articles', { filter, fields: ARTICLE_FIELDS, limit: 1 }, { tags: ['articles', `article:${slug}`] }, draft);
  return rows[0] ?? null;
}

export function listArticles(): Promise<Pick<Article, 'slug' | 'title' | 'excerpt' | 'published_at' | 'date_updated'>[]> {
  // Tolerant at image build time (no CMS); the layout's 5 minute revalidate then refreshes the page.
  return tolerant(
    () =>
      readItems<Pick<Article, 'slug' | 'title' | 'excerpt' | 'published_at' | 'date_updated'>>(
        'articles',
        { filter: publishedFilter(), fields: ['slug', 'title', 'excerpt', 'published_at', 'date_updated'], sort: ['-published_at'] },
        { tags: ['articles', 'listing:articles'] },
      ),
    [],
  );
}

export function getNavigation(key: 'header' | 'footer'): Promise<NavItem[]> {
  return tolerant(async () => {
    const rows = await readItems<{ items: NavItem[] | null }>(
      'navigation',
      { filter: siteFilter({ key: { _eq: key } }), fields: ['items'], limit: 1 },
      { tags: ['navigation', 'nav'] },
    );
    return [...(rows[0]?.items ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }, []);
}

export function getSiteSettings(): Promise<SiteSettings> {
  return tolerant(async () => {
    const rows = await readItems<SiteSettings>('site_settings', { filter: siteFilter(), fields: ['brand_name', 'contact_fallback'], limit: 1 }, { tags: ['site_settings'] });
    return rows[0] ?? { brand_name: 'Marca' };
  }, { brand_name: 'Marca' });
}

// ---- forms ---------------------------------------------------------------------------------------

const ConsentText = z.object({ id: z.string(), code: z.string().optional(), version: z.number().int().positive(), body: z.string() });
/** A forms row as read from Directus: the lead-contract definition plus presentation fields. */
export const FormRow = FormDefinition.extend({
  id: z.string(),
  name: z.string().optional(),
  success_message: z.string().nullish(),
  consent_text: ConsentText,
});
export type FormRow = z.infer<typeof FormRow>;

const FORM_FIELDS = ['id', 'key', 'name', 'version', 'success_message', 'consent_text.id', 'consent_text.code', 'consent_text.version', 'consent_text.body', 'fields.*'];

/** Last form definition read per item tag. Lets lead acceptance survive a CMS (or CMS dependency) outage on a warm pod. */
const lastKnownForms = new Map<string, FormRow>();

async function readForm(extra: Filter, itemTag: string): Promise<FormRow | null> {
  const { draft, filter } = await scope(extra);
  let rows: unknown[];
  try {
    rows = await readItems<unknown>('forms', { filter, fields: FORM_FIELDS, limit: 1 }, { tags: ['forms', 'form_fields', 'consent_texts', itemTag] }, draft);
  } catch (err) {
    const stale = draft ? undefined : lastKnownForms.get(itemTag);
    if (!stale) throw err;
    log('warn', 'form_served_from_last_known_good', { form: itemTag });
    return stale;
  }
  if (!rows[0]) return null;
  const parsed = FormRow.parse(rows[0]);
  parsed.fields = [...parsed.fields].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  if (!draft) lastKnownForms.set(itemTag, parsed);
  return parsed;
}

export function getFormById(id: string): Promise<FormRow | null> {
  return readForm({ id: { _eq: id } }, `form:${id}`);
}

export function getFormByKey(key: string): Promise<FormRow | null> {
  return readForm({ key: { _eq: key } }, `form:${key}`);
}

/** A form addressed by its public slug (used for /contacto when no page owns that path). */
export function getFormBySlug(slug: string): Promise<FormRow | null> {
  return readForm({ slug: { _eq: slug } }, `form:${slug}`);
}
