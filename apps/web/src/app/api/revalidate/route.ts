import { revalidateTag } from 'next/cache';
import { env } from '@/lib/env';
import { log } from '@/lib/log';
import { isAllowedTag } from '@/lib/revalidate-tags';
import { safeEqual } from '@/lib/secret';

export const dynamic = 'force-dynamic';

const MAX_TAGS = 20;

/** Called by the Directus Flow with header x-revalidate-secret and body {"tag": "..."} or {"tags": [...]}. */
export async function POST(request: Request): Promise<Response> {
  const provided = request.headers.get('x-revalidate-secret') ?? '';
  if (!safeEqual(provided, env.revalidateSecret())) {
    log('warn', 'revalidate_denied', {});
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }
  let body: { tag?: unknown; tags?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: 'invalid_json' }, { status: 400 });
  }
  const tags = [...(typeof body.tag === 'string' ? [body.tag] : []), ...(Array.isArray(body.tags) ? body.tags : [])];
  if (tags.length === 0 || tags.length > MAX_TAGS || !tags.every((t): t is string => typeof t === 'string' && isAllowedTag(t))) {
    return Response.json({ error: 'invalid_tags', max: MAX_TAGS }, { status: 400 });
  }
  const unique = [...new Set(tags)];
  for (const tag of unique) revalidateTag(tag, 'max');
  log('info', 'revalidated', { tags: unique });
  return Response.json({ revalidated: unique });
}
