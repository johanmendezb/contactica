import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CrmHttpError, CrmTimeoutError } from '../src/classify.js';
import { runTick } from '../src/worker.js';
import { claimBatch } from '../src/outbox.js';
import { FakeAdapter, appPool, insertLead, settings, sleep, state, workerPool } from './helpers.js';

const app = appPool();
const worker = workerPool();
afterAll(async () => {
  await app.end();
  await worker.end();
});

const ok = async (lead: { submissionId: string }) => ({ externalId: lead.submissionId, httpStatus: 201 });

describe('worker tick against the leads database', () => {
  it('success path: delivered on submission and outbox, one success attempt', async () => {
    const id = await insertLead(app);
    const adapter = new FakeAdapter(ok);
    const r = await runTick({ pool: worker, adapter, settings: settings(), onlyIds: [id] });
    expect(r).toMatchObject({ claimed: 1, delivered: 1 });
    const s = await state(worker, id);
    expect(s.submission).toBe('delivered');
    expect(s.outbox).toMatchObject({ status: 'delivered', attempts: 1, last_error: null, locked_by: null });
    expect(s.attempts).toEqual([
      { attempt_no: 1, outcome: 'success', error_class: null, crm_response_code: 201, crm_external_id: id },
    ]);
    // A second tick finds nothing to do.
    const again = await runTick({ pool: worker, adapter, settings: settings(), onlyIds: [id] });
    expect(again.claimed).toBe(0);
    expect(adapter.calls).toEqual([id]);
  });

  it('retry path: failed_retrying with next_attempt_at in the future, then delivered', async () => {
    const id = await insertLead(app);
    let n = 0;
    const adapter = new FakeAdapter(async (l) => {
      if (n++ === 0) throw new CrmHttpError(503);
      return ok(l);
    });
    // random() = 0.99 so the jittered delay is large enough to observe not-due-yet
    const cfg = settings({ backoffBaseMs: 60_000, backoffCapMs: 600_000 });
    const r1 = await runTick({ pool: worker, adapter, settings: cfg, random: () => 0.99, onlyIds: [id] });
    expect(r1).toMatchObject({ claimed: 1, retried: 1 });
    const s1 = await state(worker, id);
    expect(s1.submission).toBe('failed_retrying');
    expect(s1.outbox).toMatchObject({ status: 'pending', attempts: 1, last_error: 'http_503' });
    expect(new Date(s1.outbox.next_attempt_at).getTime()).toBeGreaterThan(Date.now() + 30_000);
    // Not due yet: nothing claimed.
    expect((await runTick({ pool: worker, adapter, settings: cfg, onlyIds: [id] })).claimed).toBe(0);
    // Make it due (the worker role may update the outbox) and tick again.
    await worker.query(`UPDATE lead_outbox SET next_attempt_at = now() WHERE submission_id = $1`, [id]);
    const r2 = await runTick({ pool: worker, adapter, settings: cfg, onlyIds: [id] });
    expect(r2.delivered).toBe(1);
    const s2 = await state(worker, id);
    expect(s2.submission).toBe('delivered');
    expect(s2.attempts.map((a) => [a.attempt_no, a.outcome])).toEqual([[1, 'crm_error'], [2, 'success']]);
  });

  it('timeout is recorded as outcome timeout and retried', async () => {
    const id = await insertLead(app);
    const adapter = new FakeAdapter(async () => {
      throw new CrmTimeoutError();
    });
    await runTick({ pool: worker, adapter, settings: settings(), onlyIds: [id] });
    const s = await state(worker, id);
    expect(s.attempts[0]).toMatchObject({ outcome: 'timeout', error_class: 'timeout' });
    expect(s.submission).toBe('failed_retrying');
    await worker.query(`UPDATE lead_outbox SET status='dead_letter' WHERE submission_id = $1`, [id]); // tidy
  });

  it('dead-letter path: attempts exhausted after maxAttempts', async () => {
    const id = await insertLead(app);
    const adapter = new FakeAdapter(async () => {
      throw new CrmHttpError(500);
    });
    const cfg = settings({ maxAttempts: 3 });
    for (let i = 0; i < 3; i++) {
      await worker.query(`UPDATE lead_outbox SET next_attempt_at = now() WHERE submission_id = $1`, [id]);
      await runTick({ pool: worker, adapter, settings: cfg, onlyIds: [id] });
    }
    const s = await state(worker, id);
    expect(s.submission).toBe('dead_letter');
    expect(s.outbox).toMatchObject({ status: 'dead_letter', attempts: 3, last_error: 'http_500' });
    expect(s.attempts).toHaveLength(3);
    // dead letter is never claimed again
    expect((await runTick({ pool: worker, adapter, settings: cfg, onlyIds: [id] })).claimed).toBe(0);
    const v = await worker.query(`SELECT attempts FROM lead_dead_letter WHERE id = $1`, [id]);
    expect(v.rows[0].attempts).toBe(3);
  });

  it('permanent 4xx goes to dead_letter immediately, 429 does not', async () => {
    const bad = await insertLead(app);
    const throttled = await insertLead(app);
    const adapter = new FakeAdapter(async (l) => {
      throw new CrmHttpError(l.submissionId === bad ? 422 : 429);
    });
    await runTick({ pool: worker, adapter, settings: settings({ maxAttempts: 5 }), onlyIds: [bad, throttled] });
    const sb = await state(worker, bad);
    expect(sb.submission).toBe('dead_letter');
    expect(sb.attempts[0]).toMatchObject({ outcome: 'rejected', error_class: 'http_422', crm_response_code: 422 });
    const st = await state(worker, throttled);
    expect(st.submission).toBe('failed_retrying');
    expect(st.attempts[0]).toMatchObject({ outcome: 'crm_error', error_class: 'http_429' });
    await worker.query(`UPDATE lead_outbox SET status='dead_letter' WHERE submission_id = $1`, [throttled]);
  });

  it('two concurrent workers never deliver the same lead twice (SKIP LOCKED)', async () => {
    const ids = await Promise.all(Array.from({ length: 20 }, () => insertLead(app)));
    const calls: string[] = [];
    const slowOk = new FakeAdapter(async (l) => {
      calls.push(l.submissionId);
      await sleep(30);
      return { externalId: l.submissionId, httpStatus: 201 };
    });
    const w1 = settings({ batch: 20 });
    const w2 = settings({ batch: 20 });
    const [r1, r2] = await Promise.all([
      runTick({ pool: worker, adapter: slowOk, settings: w1, onlyIds: ids }),
      runTick({ pool: worker, adapter: slowOk, settings: w2, onlyIds: ids }),
    ]);
    expect(r1.claimed + r2.claimed).toBe(20);
    expect(r1.delivered + r2.delivered).toBe(20);
    expect(calls).toHaveLength(20);
    expect(new Set(calls).size).toBe(20);
    const attempts = await worker.query(
      `SELECT count(*)::int AS n FROM lead_delivery_attempt WHERE submission_id = ANY($1::uuid[])`,
      [ids],
    );
    expect(attempts.rows[0].n).toBe(20);
  });

  describe('stale lock recovery', () => {
    let id: string;
    beforeAll(async () => {
      id = await insertLead(app);
    });
    it('a fresh lock is not reclaimable, an old one is, and the zombie result is discarded', async () => {
      const dead = settings();
      const [row] = await claimBatch(worker, { workerId: dead.workerId, batch: 5, lockTimeoutMs: 60_000, onlyIds: [id] });
      expect(row?.submissionId).toBe(id);
      // fresh lock: second worker gets nothing
      expect(await claimBatch(worker, { workerId: 'other', batch: 5, lockTimeoutMs: 60_000, onlyIds: [id] })).toHaveLength(0);
      // age the lock past the timeout
      await worker.query(`UPDATE lead_outbox SET locked_at = now() - interval '10 minutes' WHERE submission_id = $1`, [id]);
      const adapter = new FakeAdapter(ok);
      const live = settings({ lockTimeoutMs: 5 * 60_000 });
      const r = await runTick({ pool: worker, adapter, settings: live, onlyIds: [id] });
      expect(r.delivered).toBe(1);
      // the original (dead) owner no longer holds the lock: completing is refused
      const { completeAttempt } = await import('../src/outbox.js');
      const accepted = await completeAttempt(worker, {
        submissionId: id, workerId: dead.workerId, attemptNo: 1, startedAt: new Date(),
        outcome: 'crm_error', crmResponseCode: 500, crmExternalId: null, errorClass: 'http_500', next: 'retry',
      });
      expect(accepted).toBe(false);
      expect((await state(worker, id)).submission).toBe('delivered');
    });
  });
});

describe('lead-crm-delivery flag', () => {
  it('OFF leaves the lead pending in the outbox, ON drains it with one delivery', async () => {
    const id = await insertLead(app);
    const adapter = new FakeAdapter(ok);
    const off = await runTick({ pool: worker, adapter, settings: settings(), onlyIds: [id], deliveryEnabled: async () => false });
    expect(off).toMatchObject({ paused: true, claimed: 0 });
    expect((await state(worker, id)).submission).toBe('pending_delivery');
    expect(adapter.calls).toEqual([]);
    const on = await runTick({ pool: worker, adapter, settings: settings(), onlyIds: [id], deliveryEnabled: async () => true });
    expect(on).toMatchObject({ claimed: 1, delivered: 1 });
    expect((await state(worker, id)).submission).toBe('delivered');
    expect(adapter.calls).toEqual([id]);
  });
});
