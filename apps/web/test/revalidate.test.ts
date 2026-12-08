import { beforeEach, describe, expect, it, vi } from 'vitest';

const revalidateTag = vi.fn();
vi.mock('next/cache', () => ({ revalidateTag }));

const { POST } = await import('@/app/api/revalidate/route');
const { isAllowedTag } = await import('@/lib/revalidate-tags');

const call = (secret: string | null, body: unknown) =>
  POST(
    new Request('http://localhost/api/revalidate', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(secret === null ? {} : { 'x-revalidate-secret': secret }) },
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  revalidateTag.mockClear();
  process.env.REVALIDATE_SECRET = 'unit-test-secret';
});

describe('POST /api/revalidate', () => {
  it('rejects a missing or wrong secret and revalidates nothing', async () => {
    expect((await call(null, { tag: 'pages' })).status).toBe(401);
    expect((await call('wrong', { tag: 'pages' })).status).toBe(401);
    expect((await call('unit-test-secret'.slice(0, -1), { tag: 'pages' })).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it('rejects everything when the server has no secret configured', async () => {
    process.env.REVALIDATE_SECRET = '';
    expect((await call('', { tag: 'pages' })).status).toBe(401);
  });

  it('revalidates allowed tags with the max profile', async () => {
    const res = await call('unit-test-secret', { tag: 'pages' });
    expect(res.status).toBe(200);
    expect(revalidateTag).toHaveBeenCalledWith('pages', 'max');
    await call('unit-test-secret', { tags: ['product:seguro-auto', 'article:x'] });
    expect(revalidateTag).toHaveBeenCalledTimes(3);
  });

  it('rejects unknown tags and oversized batches', async () => {
    expect((await call('unit-test-secret', { tag: 'directus_users' })).status).toBe(400);
    expect((await call('unit-test-secret', { tags: Array.from({ length: 21 }, (_, i) => `page:p${i}`) })).status).toBe(400);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it('allowlist accepts collection and item tags only', () => {
    expect(isAllowedTag('financial_products')).toBe(true);
    expect(isAllowedTag('form:contact')).toBe(true);
    expect(isAllowedTag('product:../../etc')).toBe(false);
    expect(isAllowedTag('')).toBe(false);
  });
});
