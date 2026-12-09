import { revalidateTag } from 'next/cache';
import { env } from '@/lib/env';
import { ensureFlags } from '@/lib/flags';
import { log } from '@/lib/log';
import { getRegistry } from '@contactica/feature-flags';
import { safeEqual } from '@/lib/secret';

export const dynamic = 'force-dynamic';

/**
 * Called when a flag is toggled (ADR-0014). Locally: `pnpm flags:set` or a manual curl. Production: an App
 * Configuration change event forwarded to this route (verify the Event Grid wiring with the provider).
 * Body: {"key": "<flag key>"}. Only flags whose registry entry has affects_cache revalidate their cache tags.
 */
export async function POST(request: Request): Promise<Response> {
  if (!safeEqual(request.headers.get('x-revalidate-secret') ?? '', env.revalidateSecret())) {
    log('warn', 'flags_changed_denied', {});
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }
  let key: unknown;
  try {
    key = ((await request.json()) as { key?: unknown }).key;
  } catch {
    return Response.json({ error: 'invalid_json' }, { status: 400 });
  }
  await ensureFlags();
  const def = typeof key === 'string' ? getRegistry().get(key) : undefined;
  if (!def) return Response.json({ error: 'unknown_flag' }, { status: 404 });
  const tags = def.affects_cache ? [...new Set([...def.cache_tags, `flag:${def.key}`])] : [];
  for (const tag of tags) revalidateTag(tag, 'max');
  log('info', 'flag_changed', { flag: def.key, revalidated: tags });
  return Response.json({ flag: def.key, revalidated: tags });
}
