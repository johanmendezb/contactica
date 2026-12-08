import type { Pool } from 'pg';
import type { CrmLead } from './adapter.js';
import type { AttemptOutcome } from './classify.js';

export interface ClaimedRow {
  submissionId: string;
  attempts: number;
}

export interface ClaimOptions {
  workerId: string;
  batch: number;
  lockTimeoutMs: number;
  /** Restrict the claim to these submissions (tests share a database with real data). */
  onlyIds?: string[];
}

/**
 * Claim due rows in one short transaction, then release the row locks by committing.
 * FOR UPDATE SKIP LOCKED means two workers never pick the same row; the status flip to 'in_flight'
 * (with locked_by/locked_at) keeps it claimed after the commit. Rows stuck in 'in_flight' longer
 * than lockTimeoutMs belong to a dead worker and are reclaimable.
 */
export async function claimBatch(pool: Pool, opts: ClaimOptions): Promise<ClaimedRow[]> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const res = await client.query<{ submission_id: string; attempts: number }>(
      `UPDATE lead_outbox SET status = 'in_flight', locked_by = $1, locked_at = now()
       WHERE submission_id IN (
         SELECT submission_id FROM lead_outbox
         WHERE ((status = 'pending' AND next_attempt_at <= now())
             OR (status = 'in_flight' AND locked_at < now() - make_interval(secs => $3::double precision)))
           AND ($4::uuid[] IS NULL OR submission_id = ANY($4::uuid[]))
         ORDER BY next_attempt_at
         LIMIT $2
         FOR UPDATE SKIP LOCKED)
       RETURNING submission_id, attempts`,
      [opts.workerId, opts.batch, opts.lockTimeoutMs / 1000, opts.onlyIds ?? null],
    );
    await client.query('COMMIT');
    return res.rows.map((r) => ({ submissionId: r.submission_id, attempts: r.attempts }));
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export async function loadLead(pool: Pool, submissionId: string): Promise<CrmLead | null> {
  const res = await pool.query(
    `SELECT id, site, form_key, form_version, payload, consent_text_version, consent_given_at,
            source_url, utm FROM lead_submission WHERE id = $1`,
    [submissionId],
  );
  const r = res.rows[0];
  if (!r) return null;
  return {
    submissionId: r.id,
    site: r.site,
    formKey: r.form_key,
    formVersion: r.form_version,
    payload: r.payload,
    consentTextVersion: r.consent_text_version,
    consentGivenAt: new Date(r.consent_given_at).toISOString(),
    sourceUrl: r.source_url,
    utm: r.utm,
  };
}

export interface Completion {
  submissionId: string;
  workerId: string;
  attemptNo: number;
  startedAt: Date;
  outcome: AttemptOutcome;
  crmResponseCode: number | null;
  crmExternalId: string | null;
  errorClass: string | null;
  /** Result of the transition. */
  next: 'delivered' | 'retry' | 'dead_letter';
  nextAttemptAt?: Date;
}

/**
 * Record the attempt and move outbox + submission in ONE transaction, guarded by the lock owner.
 * Returns false (and writes nothing) when this worker no longer owns the row, for example because
 * a stale lock was reclaimed while this attempt was still running.
 */
export async function completeAttempt(pool: Pool, c: Completion): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const attempts = c.attemptNo;
    const lastError = c.next === 'delivered' ? null : c.errorClass;
    const outboxStatus = c.next === 'delivered' ? 'delivered' : c.next === 'dead_letter' ? 'dead_letter' : 'pending';
    const upd = await client.query(
      `UPDATE lead_outbox SET status = $3, attempts = $4, last_error = $5,
              next_attempt_at = COALESCE($6::timestamptz, next_attempt_at), locked_by = NULL, locked_at = NULL
       WHERE submission_id = $1 AND status = 'in_flight' AND locked_by = $2`,
      [c.submissionId, c.workerId, outboxStatus, attempts, lastError, c.nextAttemptAt ?? null],
    );
    if (upd.rowCount !== 1) {
      await client.query('ROLLBACK');
      return false;
    }
    await client.query(
      `INSERT INTO lead_delivery_attempt
         (submission_id, attempt_no, started_at, finished_at, outcome, crm_response_code, crm_external_id, error_class)
       VALUES ($1, $2, $3, now(), $4, $5, $6, $7)`,
      [c.submissionId, c.attemptNo, c.startedAt, c.outcome, c.crmResponseCode, c.crmExternalId, c.errorClass],
    );
    const submissionStatus =
      c.next === 'delivered' ? 'delivered' : c.next === 'dead_letter' ? 'dead_letter' : 'failed_retrying';
    await client.query(`UPDATE lead_submission SET status = $2 WHERE id = $1`, [c.submissionId, submissionStatus]);
    await client.query('COMMIT');
    return true;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
