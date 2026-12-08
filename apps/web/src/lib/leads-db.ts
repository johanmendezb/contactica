import pg from 'pg';
import { env } from './env';

let pool: pg.Pool | undefined;

/** lead_app role: INSERT on submission and outbox, SELECT on (id, status, idempotency_key) only. */
export function getLeadsPool(): pg.Pool {
  pool ??= new pg.Pool({ connectionString: env.leadsDatabaseUrl(), max: 5, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 3000 });
  return pool;
}

export interface NewSubmission {
  id: string;
  site: string;
  formKey: string;
  formVersion: number;
  payload: Record<string, unknown>;
  consentTextVersion: number;
  idempotencyKey: string;
  sourceUrl?: string;
  utm?: Record<string, string>;
  isTest: boolean;
}

/**
 * One transaction: lead_submission + lead_outbox. A repeated idempotency key inserts nothing and
 * returns the original submission id (replay = true). Commit happens before the caller answers 202.
 */
export async function insertSubmission(s: NewSubmission): Promise<{ id: string; replay: boolean }> {
  const client = await getLeadsPool().connect();
  try {
    await client.query('BEGIN');
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO lead_submission
         (id, site, form_key, form_version, payload, consent_text_version, consent_given_at, idempotency_key, source_url, utm, status, is_test)
       VALUES ($1, $2, $3, $4, $5, $6, now(), $7, $8, $9, 'pending_delivery', $10)
       ON CONFLICT (idempotency_key) DO NOTHING
       RETURNING id`,
      [s.id, s.site, s.formKey, s.formVersion, JSON.stringify(s.payload), s.consentTextVersion, s.idempotencyKey, s.sourceUrl ?? null, s.utm ? JSON.stringify(s.utm) : null, s.isTest],
    );
    if (inserted.rowCount === 0) {
      await client.query('ROLLBACK');
      const existing = await client.query<{ id: string }>('SELECT id FROM lead_submission WHERE idempotency_key = $1', [s.idempotencyKey]);
      const row = existing.rows[0];
      if (!row) throw new Error('idempotency conflict without a stored row');
      return { id: row.id, replay: true };
    }
    await client.query('INSERT INTO lead_outbox (submission_id) VALUES ($1)', [s.id]);
    await client.query('COMMIT');
    return { id: s.id, replay: false };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export async function pingLeadsDb(): Promise<boolean> {
  try {
    await getLeadsPool().query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
