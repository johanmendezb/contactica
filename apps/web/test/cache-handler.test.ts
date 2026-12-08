import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
// REDIS_URL is empty in the test env, so this exercises the process-local fallback with the same semantics.
const Handler = require('../cache-handler.cjs') as new () => {
  get(key: string, ctx?: object): Promise<{ value: unknown; lastModified: number } | null>;
  set(key: string, data: unknown, ctx?: object): Promise<void>;
  revalidateTag(tags: string | string[]): Promise<void>;
};

describe('cache handler', () => {
  it('returns what was stored and misses unknown keys', async () => {
    const h = new Handler();
    await h.set('k1', { kind: 'FETCH', data: { body: 'x' } }, { tags: ['pages'] });
    expect((await h.get('k1'))?.value).toEqual({ kind: 'FETCH', data: { body: 'x' } });
    expect(await h.get('missing')).toBeNull();
  });

  it('treats an entry as a miss after one of its tags is revalidated', async () => {
    const h = new Handler();
    await h.set('k2', { kind: 'FETCH' }, { tags: ['product:a'] });
    await h.set('k3', { kind: 'APP_PAGE', headers: { 'x-next-cache-tags': 'article:b,_N_T_/blog' } });
    await new Promise((r) => setTimeout(r, 5));
    await h.revalidateTag('product:a');
    await h.revalidateTag(['article:b']);
    expect(await h.get('k2')).toBeNull();
    expect(await h.get('k3')).toBeNull();
    await h.set('k2', { kind: 'FETCH' }, { tags: ['product:a'] }); // rewritten after the revalidation: fresh again
    expect(await h.get('k2')).not.toBeNull();
  });
});
