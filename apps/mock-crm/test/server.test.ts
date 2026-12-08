import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMockCrm } from '../src/server.js';

const KEY = 'test-key';
const auth = { authorization: `Bearer ${KEY}`, 'content-type': 'application/json' };

describe('mock CRM', () => {
  const crm = createMockCrm({ apiKey: KEY, slowMs: 150, random: () => 0.1 });
  let base = '';

  beforeAll(async () => {
    await new Promise<void>((r) => crm.server.listen(0, r));
    base = `http://127.0.0.1:${(crm.server.address() as AddressInfo).port}`;
  });
  afterAll(async () => {
    crm.server.closeAllConnections();
    await new Promise((r) => crm.server.close(r));
  });

  const put = (id: string, body: unknown = { payload: { full_name: 'A' } }) =>
    fetch(`${base}/leads/${id}`, { method: 'PUT', headers: auth, body: JSON.stringify(body) });

  it('requires the bearer key', async () => {
    expect((await fetch(`${base}/leads`)).status).toBe(401);
    expect((await fetch(`${base}/leads/x`, { method: 'PUT', body: '{}' })).status).toBe(401);
  });

  it('upserts idempotently: 201 then 200, one record', async () => {
    crm.setMode('none');
    expect((await put('a1')).status).toBe(201);
    expect((await put('a1')).status).toBe(200);
    expect(crm.store.size).toBe(1);
    expect(crm.store.get('a1')?.version).toBe(2);
    const list = (await (await fetch(`${base}/leads`, { headers: auth })).json()) as { count: number };
    expect(list.count).toBe(1);
  });

  it('switches mode at runtime and down returns 503', async () => {
    const res = await fetch(`${base}/__admin/mode`, { method: 'POST', headers: auth, body: '{"mode":"down"}' });
    expect(res.status).toBe(200);
    expect(((await (await fetch(`${base}/__admin/mode`, { headers: auth })).json()) as { mode: string }).mode).toBe('down');
    expect((await put('b1')).status).toBe(503);
    expect(crm.store.has('b1')).toBe(false);
    const bad = await fetch(`${base}/__admin/mode`, { method: 'POST', headers: auth, body: '{"mode":"nope"}' });
    expect(bad.status).toBe(400);
  });

  it('flaky fails when the random draw is below 0.5', async () => {
    crm.setMode('flaky');
    expect((await put('c1')).status).toBe(500);
  });

  it('slow delays the response but still stores', async () => {
    crm.setMode('slow');
    const t0 = Date.now();
    expect((await put('d1')).status).toBe(201);
    expect(Date.now() - t0).toBeGreaterThanOrEqual(140);
  });

  it('serves an HTML page that escapes content', async () => {
    crm.setMode('none');
    await put('e1', { payload: { full_name: '<script>x</script>' } });
    const html = await (await fetch(`${base}/`)).text();
    expect(html).toContain('Mock CRM');
    expect(html).not.toContain('<script>x</script>');
  });
});
