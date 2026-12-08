import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';
import type { CrmAdapter, CrmLead } from '../src/adapter.js';
import type { WorkerSettings } from '../src/worker.js';

// Load the repo .env for connection strings when the shell has not exported them.
const envFile = resolve(import.meta.dirname, '../../../.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && process.env[m[1] as string] === undefined) process.env[m[1] as string] = m[2] as string;
  }
}

export const appPool = () => new pg.Pool({ connectionString: process.env.LEADS_DATABASE_URL, max: 3 });
export const workerPool = () => new pg.Pool({ connectionString: process.env.WORKER_DATABASE_URL, max: 8 });

/** Insert submission + outbox in one transaction exactly as the web app does (role lead_app). */
export async function insertLead(app: pg.Pool, id = randomUUID()): Promise<string> {
  const client = await app.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO lead_submission (id, site, form_key, form_version, payload, consent_text_version,
         consent_given_at, idempotency_key, status)
       VALUES ($1, 'test', 'contact', 1, $2, 1, now(), $3, 'pending_delivery')`,
      [id, JSON.stringify({ full_name: 'Test Person', email: 'test@example.invalid' }), `test-${id}`],
    );
    await client.query(`INSERT INTO lead_outbox (submission_id) VALUES ($1)`, [id]);
    await client.query('COMMIT');
    return id;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

export async function state(worker: pg.Pool, id: string) {
  const o = await worker.query(
    `SELECT status, attempts, last_error, next_attempt_at, locked_by FROM lead_outbox WHERE submission_id = $1`,
    [id],
  );
  const s = await worker.query(`SELECT status FROM lead_submission WHERE id = $1`, [id]);
  const a = await worker.query(
    `SELECT attempt_no, outcome, error_class, crm_response_code, crm_external_id
       FROM lead_delivery_attempt WHERE submission_id = $1 ORDER BY attempt_no`,
    [id],
  );
  return { outbox: o.rows[0], submission: s.rows[0]?.status as string, attempts: a.rows };
}

export const settings = (over: Partial<WorkerSettings> = {}): WorkerSettings => ({
  workerId: `test-${randomUUID().slice(0, 8)}`,
  batch: 10,
  maxAttempts: 3,
  backoffBaseMs: 50,
  backoffCapMs: 200,
  lockTimeoutMs: 60_000,
  pollMs: 50,
  ...over,
});

export class FakeAdapter implements CrmAdapter {
  calls: string[] = [];
  constructor(private readonly behave: (lead: CrmLead) => Promise<{ externalId: string; httpStatus: number }>) {}
  async upsertLead(lead: CrmLead) {
    this.calls.push(lead.submissionId);
    return this.behave(lead);
  }
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
