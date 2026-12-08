import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FormRow } from '@/lib/content';

const form: FormRow = {
  id: 'f1',
  key: 'contact',
  version: 1,
  name: 'Contacto',
  success_message: null,
  consent_text: { id: 'c1', version: 1, body: '<p>ok</p>' },
  fields: [
    { name: 'full_name', label: 'Nombre', type: 'text', required: true, validation: { min: 2, max: 120 } },
    { name: 'email', label: 'Correo', type: 'email', required: true },
    { name: 'phone', label: 'Tel', type: 'phone', required: false },
    { name: 'product_interest', label: 'Producto', type: 'select', required: true, options: [{ value: 'seguro-auto', label: 'Auto' }, 'seguro-vida'] },
  ],
};
vi.mock('@/lib/content', () => ({ getFormByKey: vi.fn(async (k: string) => (k === 'contact' ? form : null)) }));

const { POST } = await import('@/app/api/leads/route');
const { getLeadsPool } = await import('@/lib/leads-db');
const { resetRateLimitMemory } = await import('@/lib/rate-limit');

const hasDb = Boolean(process.env.LEADS_DATABASE_URL);
const adminUrl = process.env.POSTGRES_PASSWORD
  ? `postgres://postgres:${process.env.POSTGRES_PASSWORD}@localhost:${process.env.POSTGRES_HOST_PORT ?? '5432'}/leads`
  : '';

const body = (over: Record<string, unknown> = {}) => ({
  siteId: 'main',
  formKey: 'contact',
  formVersion: 1,
  fields: { full_name: 'Test Person', email: 'unit@example.invalid', phone: '', product_interest: 'seguro-auto' },
  consent: { textVersion: 1, accepted: true },
  honeypot: '',
  ...over,
});

let ipCounter = 0;
function post(payload: unknown, headers: Record<string, string> = {}, ip = `10.0.0.${++ipCounter}`) {
  return POST(
    new Request('http://localhost/api/leads', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip, ...headers },
      body: typeof payload === 'string' ? payload : JSON.stringify(payload),
    }),
  );
}
const rows = async (key: string) =>
  (await getLeadsPool().query('SELECT id, status FROM lead_submission WHERE idempotency_key = $1', [`main:contact:${key}`])).rows;

beforeEach(() => {
  resetRateLimitMemory();
  process.env.RATE_LIMIT_MAX = '20';
});
afterAll(async () => {
  if (hasDb) await getLeadsPool().end();
});

describe.skipIf(!hasDb)('POST /api/leads (real leads database)', () => {
  it('stores submission and outbox in one transaction and answers 202 with the id', async () => {
    const key = randomUUID();
    const res = await post(body(), { 'idempotency-key': key, 'x-synthetic-test': 'unit' });
    expect(res.status).toBe(202);
    const { submissionId } = (await res.json()) as { submissionId: string };
    expect(await rows(key)).toEqual([{ id: submissionId, status: 'pending_delivery' }]);
    if (adminUrl) {
      const admin = new pg.Client({ connectionString: adminUrl });
      await admin.connect();
      const r = await admin.query('SELECT s.is_test, s.payload, o.status AS outbox FROM lead_submission s JOIN lead_outbox o ON o.submission_id = s.id WHERE s.id = $1', [submissionId]);
      await admin.end();
      expect(r.rows[0]).toMatchObject({ is_test: true, outbox: 'pending', payload: { full_name: 'Test Person', product_interest: 'seguro-auto' } });
      expect(r.rows[0].payload).not.toHaveProperty('phone'); // empty optional field is not stored
    }
  });

  it('replays an idempotent retry: same submission id, still one row', async () => {
    const key = randomUUID();
    const first = (await (await post(body(), { 'idempotency-key': key })).json()) as { submissionId: string };
    const second = await post(body(), { 'idempotency-key': key });
    expect(second.status).toBe(202);
    expect(((await second.json()) as { submissionId: string }).submissionId).toBe(first.submissionId);
    expect(await rows(key)).toHaveLength(1);
  });

  it('honeypot answers 202 and stores nothing', async () => {
    const key = randomUUID();
    const res = await post(body({ honeypot: 'http://spam.invalid' }), { 'idempotency-key': key });
    expect(res.status).toBe(202);
    expect(await rows(key)).toHaveLength(0);
  });

  it('rejects bad requests without storing', async () => {
    const key = randomUUID();
    const h = { 'idempotency-key': key };
    expect((await post(body(), {})).status).toBe(400); // no Idempotency-Key
    expect((await post('{not json', h)).status).toBe(400);
    expect((await post(body({ fields: { ...body().fields, email: 'nope' } }), h)).status).toBe(422);
    expect((await post(body({ fields: { ...body().fields, extra: 'x' } }), h)).status).toBe(422); // unknown field
    expect((await post(body({ fields: { ...body().fields, product_interest: 'other' } }), h)).status).toBe(422);
    expect((await post(body({ consent: { textVersion: 1, accepted: false } }), h)).status).toBe(422);
    expect((await post(body({ consent: { textVersion: 9, accepted: true } }), h)).status).toBe(409);
    expect((await post(body({ formKey: 'ghost' }), h)).status).toBe(422);
    expect(await rows(key)).toHaveLength(0);
  });

  it('rate limits per client with 429 and Retry-After', async () => {
    process.env.RATE_LIMIT_MAX = '2';
    const ip = '203.0.113.9';
    const h = () => ({ 'idempotency-key': randomUUID() });
    expect((await post(body(), h(), ip)).status).toBe(202);
    expect((await post(body(), h(), ip)).status).toBe(202);
    const limited = await post(body(), h(), ip);
    expect(limited.status).toBe(429);
    expect(limited.headers.get('retry-after')).toBeTruthy();
  });
});
