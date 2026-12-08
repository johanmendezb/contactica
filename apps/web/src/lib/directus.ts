import { draftMode } from 'next/headers';
import { env } from './env';
import { log } from './log';

export class DirectusError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

export interface QueryOptions {
  filter?: Record<string, unknown>;
  fields?: string[];
  sort?: string[];
  limit?: number;
}

export interface CacheOptions {
  /** Cache tags: one per collection and one per item (see docs/40-architecture/rendering-and-caching.md). */
  tags: string[];
  /** Seconds. A safety net behind tag revalidation, not the primary freshness mechanism. */
  revalidate?: number;
}

const DEFAULT_REVALIDATE = 300;
const TIMEOUT_MS = 4000;

/** True when Next draft mode is on for this request. Outside a request (build, tests) it is false. */
export async function isDraft(): Promise<boolean> {
  try {
    return (await draftMode()).isEnabled;
  } catch {
    return false;
  }
}

/** Filter that every public read must carry: published, this site, publish_at reached. */
export function publishedFilter(extra?: Record<string, unknown>, opts: { hasStatus?: boolean } = {}): Record<string, unknown> {
  const parts: Record<string, unknown>[] = [{ site: { key: { _eq: env.siteId() } } }];
  if (opts.hasStatus !== false) {
    parts.push({ status: { _eq: 'published' } });
    parts.push({ _or: [{ publish_at: { _null: true } }, { publish_at: { _lte: '$NOW' } }] });
  }
  if (extra) parts.push(extra);
  return { _and: parts };
}

/** Draft mode keeps the site filter and drops the status gate. */
export function siteFilter(extra?: Record<string, unknown>): Record<string, unknown> {
  return publishedFilter(extra, { hasStatus: false });
}

function buildUrl(collection: string, q: QueryOptions): string {
  const p = new URLSearchParams();
  if (q.filter) p.set('filter', JSON.stringify(q.filter));
  if (q.fields) p.set('fields', q.fields.join(','));
  if (q.sort) p.set('sort', q.sort.join(','));
  p.set('limit', String(q.limit ?? 100));
  return `${env.directusUrl()}/items/${collection}?${p.toString()}`;
}

/**
 * Typed read of a Directus collection through the Next fetch cache. In draft mode the cache is
 * bypassed so editors see unpublished rows; callers decide the filter via `publishedFilter`/`siteFilter`.
 */
export async function readItems<T>(collection: string, q: QueryOptions, cache: CacheOptions, draft = false): Promise<T[]> {
  const url = buildUrl(collection, q);
  const init: RequestInit & { next?: { tags: string[]; revalidate: number } } = {
    headers: { Authorization: `Bearer ${env.directusToken()}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  };
  if (draft) init.cache = 'no-store';
  else init.next = { tags: cache.tags, revalidate: cache.revalidate ?? DEFAULT_REVALIDATE };
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (err) {
    log('error', 'directus_unreachable', { collection, error: (err as Error).name });
    throw new DirectusError(`Directus unreachable (${collection})`);
  }
  if (!res.ok) {
    log('error', 'directus_error', { collection, status: res.status });
    throw new DirectusError(`Directus ${res.status} (${collection})`, res.status);
  }
  const body = (await res.json()) as { data?: T[] };
  return body.data ?? [];
}

export async function directusPing(): Promise<boolean> {
  try {
    const res = await fetch(`${env.directusUrl()}/server/ping`, { cache: 'no-store', signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch {
    return false;
  }
}
