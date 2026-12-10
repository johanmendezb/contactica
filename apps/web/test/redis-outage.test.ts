import { createRequire } from 'node:module';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);
type Handler = {
  get(key: string, ctx?: object): Promise<{ value: unknown; lastModified: number } | null>;
  set(key: string, data: unknown, ctx?: object): Promise<void>;
  revalidateTag(tags: string | string[]): Promise<void>;
};
const HandlerClass = require('../cache-handler.cjs') as (new () => Handler) & { __setClientForTest(c: unknown): void };

const downClient = () => ({
  get: vi.fn(async () => {
    throw new Error('ECONNREFUSED');
  }),
  set: vi.fn(async () => {
    throw new Error('ECONNREFUSED');
  }),
  mget: vi.fn(async () => {
    throw new Error('ECONNREFUSED');
  }),
  pipeline: vi.fn(() => ({ set: vi.fn(), exec: async () => Promise.reject(new Error('ECONNREFUSED')) })),
});
const hangingClient = () => ({
  get: vi.fn(() => new Promise(() => undefined)),
  set: vi.fn(() => new Promise(() => undefined)),
  mget: vi.fn(() => new Promise(() => undefined)),
  pipeline: vi.fn(() => ({ set: vi.fn(), exec: () => new Promise(() => undefined) })),
});

describe('cache handler with Redis down', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    HandlerClass.__setClientForTest(undefined);
    warn.mockRestore();
  });

  it('never throws and keeps serving what this process already stored', async () => {
    HandlerClass.__setClientForTest(downClient());
    const h = new HandlerClass();
    await expect(h.set('o1', { kind: 'FETCH', data: 1 }, { tags: ['t'] })).resolves.toBeUndefined();
    expect((await h.get('o1'))?.value).toEqual({ kind: 'FETCH', data: 1 });
    expect(await h.get('unknown')).toBeNull();
    await expect(h.revalidateTag('t')).resolves.toBeUndefined();
    expect(await h.get('o1')).toBeNull(); // the local invalidation still holds
  });

  it('fails fast on a hanging Redis and then skips it (circuit breaker)', async () => {
    const c = hangingClient();
    HandlerClass.__setClientForTest(c);
    const h = new HandlerClass();
    await h.set('o2', { kind: 'FETCH' });
    const t0 = Date.now();
    await h.get('o2');
    await h.get('o2');
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(c.get).toHaveBeenCalledTimes(0); // set already opened the breaker, so reads skip Redis
    expect(c.set).toHaveBeenCalledTimes(1);
  });

  it('logs once per interval, not once per failure', async () => {
    HandlerClass.__setClientForTest(downClient());
    const h = new HandlerClass();
    for (let i = 0; i < 5; i++) await h.set(`l${i}`, { kind: 'FETCH' });
    for (let i = 0; i < 5; i++) await h.get(`l${i}`);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('rate limiter with Redis down', () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock('@/lib/redis');
  });

  it('falls back to the in-memory window on errors and still enforces the limit', async () => {
    vi.doMock('@/lib/redis', () => ({
      getRedis: () => ({
        incr: async () => {
          throw new Error('ECONNREFUSED');
        },
        expire: async () => undefined,
      }),
    }));
    const { rateLimit, resetRateLimitMemory } = await import('@/lib/rate-limit');
    resetRateLimitMemory();
    expect((await rateLimit('k', 2)).allowed).toBe(true);
    expect((await rateLimit('k', 2)).allowed).toBe(true);
    expect((await rateLimit('k', 2)).allowed).toBe(false);
  });

  it('a Redis that rejects immediately (no offline queue) never delays the caller', async () => {
    vi.doMock('@/lib/redis', () => ({
      getRedis: () => ({ incr: () => Promise.reject(new Error("Stream isn't writeable and enableOfflineQueue options is false")), expire: async () => undefined }),
    }));
    const { rateLimit, resetRateLimitMemory } = await import('@/lib/rate-limit');
    resetRateLimitMemory();
    const t0 = Date.now();
    expect((await rateLimit('fast', 5)).allowed).toBe(true);
    expect(Date.now() - t0).toBeLessThan(200);
  });
});
