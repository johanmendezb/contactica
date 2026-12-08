import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMockCrm } from '../../mock-crm/src/server.js';
import { HttpCrmAdapter } from '../src/adapter.js';
import { runTick } from '../src/worker.js';
import { appPool, insertLead, settings, state, workerPool } from './helpers.js';

const KEY = 'e2e-key';
const app = appPool();
const worker = workerPool();
const crm = createMockCrm({ apiKey: KEY, mode: 'down', slowMs: 400 });
let adapter: HttpCrmAdapter;
let slowAdapter: HttpCrmAdapter;

beforeAll(async () => {
  await new Promise<void>((r) => crm.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(crm.server.address() as AddressInfo).port}`;
  adapter = new HttpCrmAdapter(base, KEY, 2000);
  slowAdapter = new HttpCrmAdapter(base, KEY, 100); // shorter than the CRM slow delay
});
afterAll(async () => {
  crm.server.closeAllConnections();
  await new Promise((r) => crm.server.close(r));
  await app.end();
  await worker.end();
});

const makeDue = (id: string) =>
  worker.query(`UPDATE lead_outbox SET next_attempt_at = now() WHERE submission_id = $1`, [id]);

describe('end to end with the real mock CRM', () => {
  it('CRM down -> failed_retrying -> CRM up -> delivered exactly once', async () => {
    const id = await insertLead(app);
    const cfg = settings({ maxAttempts: 8 });

    crm.setMode('down');
    await runTick({ pool: worker, adapter, settings: cfg, onlyIds: [id] });
    let s = await state(worker, id);
    expect(s.submission).toBe('failed_retrying');
    expect(s.outbox).toMatchObject({ status: 'pending', last_error: 'http_503' });
    expect(crm.store.size).toBe(0);

    await makeDue(id);
    await runTick({ pool: worker, adapter, settings: cfg, onlyIds: [id] });
    expect((await state(worker, id)).attempts).toHaveLength(2);

    crm.setMode('none');
    await makeDue(id);
    const r = await runTick({ pool: worker, adapter, settings: cfg, onlyIds: [id] });
    expect(r.delivered).toBe(1);
    s = await state(worker, id);
    expect(s.submission).toBe('delivered');
    expect(s.attempts.map((a) => a.outcome)).toEqual(['crm_error', 'crm_error', 'success']);
    expect(crm.store.size).toBe(1);
    expect(crm.store.get(id)?.version).toBe(1);

    // More ticks never resend a delivered lead.
    await runTick({ pool: worker, adapter, settings: cfg, onlyIds: [id] });
    expect(crm.store.size).toBe(1);
    expect(crm.store.get(id)?.version).toBe(1);
  });

  it('timeout with unknown outcome: the retry updates the same CRM record, no duplicate', async () => {
    crm.store.clear();
    crm.setMode('slow');
    const id = await insertLead(app);
    const cfg = settings();
    await runTick({ pool: worker, adapter: slowAdapter, settings: cfg, onlyIds: [id] });
    let s = await state(worker, id);
    expect(s.attempts[0]).toMatchObject({ outcome: 'timeout' });
    expect(s.submission).toBe('failed_retrying');
    await new Promise((r) => setTimeout(r, 500)); // the CRM finished the upsert after the caller gave up
    expect(crm.store.size).toBe(1);

    crm.setMode('none');
    await makeDue(id);
    await runTick({ pool: worker, adapter, settings: cfg, onlyIds: [id] });
    s = await state(worker, id);
    expect(s.submission).toBe('delivered');
    expect(crm.store.size).toBe(1); // still one record
    expect(crm.store.get(id)?.version).toBe(2); // updated, not duplicated
  });
});
