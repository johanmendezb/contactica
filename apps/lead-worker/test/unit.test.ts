import { describe, expect, it } from 'vitest';
import { runTick } from '../src/worker.js';
import { backoffCeilingMs, backoffDelayMs } from '../src/backoff.js';
import { CrmHttpError, CrmTimeoutError, classifyError } from '../src/classify.js';

describe('backoff', () => {
  it('doubles the ceiling per attempt and caps it', () => {
    const base = 5000;
    const cap = 600_000;
    expect([1, 2, 3, 4].map((n) => backoffCeilingMs(n, base, cap))).toEqual([5000, 10_000, 20_000, 40_000]);
    expect(backoffCeilingMs(8, base, cap)).toBe(600_000); // 5000 * 128 = 640000 -> capped
    expect(backoffCeilingMs(500, base, cap)).toBe(cap); // no overflow
  });

  it('full jitter stays within [0, ceiling) and covers the range', () => {
    expect(backoffDelayMs(3, 2000, 600_000, () => 0)).toBe(0);
    expect(backoffDelayMs(3, 2000, 600_000, () => 0.999999)).toBeLessThan(8000);
    expect(backoffDelayMs(3, 2000, 600_000, () => 0.5)).toBe(4000);
    for (let i = 0; i < 1000; i++) {
      const d = backoffDelayMs(10, 5000, 600_000);
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThan(600_000);
    }
  });

  it('the demo base of 2s gives a first retry within 2s', () => {
    for (let i = 0; i < 200; i++) expect(backoffDelayMs(1, 2000, 600_000)).toBeLessThan(2000);
  });
});

describe('classifyError', () => {
  it('timeout is retryable with outcome timeout', () => {
    expect(classifyError(new CrmTimeoutError())).toMatchObject({ outcome: 'timeout', retryable: true });
  });
  it('5xx and 429 are retryable', () => {
    for (const s of [500, 502, 503, 429]) {
      expect(classifyError(new CrmHttpError(s))).toMatchObject({ outcome: 'crm_error', retryable: true });
    }
  });
  it('other 4xx are permanent rejections', () => {
    for (const s of [400, 401, 404, 422]) {
      expect(classifyError(new CrmHttpError(s))).toMatchObject({ outcome: 'rejected', retryable: false });
    }
  });
  it('network errors are retryable', () => {
    expect(classifyError(new TypeError('fetch failed'))).toMatchObject({ errorClass: 'network', retryable: true });
  });
  it('error class never carries message text', () => {
    expect(JSON.stringify(classifyError(new Error('jane@example.com')))).not.toContain('jane');
  });
});

describe('lead-crm-delivery flag in the tick', () => {
  const pool = { query: () => Promise.reject(new Error('must not touch the database while paused')) } as never;
  const adapter = { upsertLead: () => Promise.reject(new Error('must not deliver while paused')) } as never;
  const settings = { workerId: 't', batch: 1, maxAttempts: 3, backoffBaseMs: 1, backoffCapMs: 1, lockTimeoutMs: 1000, pollMs: 10 };

  it('OFF: nothing is claimed and the CRM is not called', async () => {
    const r = await runTick({ pool, adapter, settings, deliveryEnabled: async () => false });
    expect(r).toMatchObject({ paused: true, claimed: 0, delivered: 0 });
  });
});
