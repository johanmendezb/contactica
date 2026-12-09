import type { Pool } from 'pg';
import type { LeadState } from '@contactica/lead-contract';
import type { CrmAdapter } from './adapter.js';
import { backoffDelayMs } from './backoff.js';
import { classifyError } from './classify.js';
import type { WorkerConfig } from './config.js';
import { log } from './log.js';
import { claimBatch, completeAttempt, loadLead } from './outbox.js';

export type WorkerSettings = Pick<
  WorkerConfig,
  'workerId' | 'batch' | 'maxAttempts' | 'backoffBaseMs' | 'backoffCapMs' | 'lockTimeoutMs' | 'pollMs'
>;

export interface TickResult {
  claimed: number;
  delivered: number;
  retried: number;
  deadLettered: number;
  lostLock: number;
  /** True when the `lead-crm-delivery` flag is OFF: nothing was claimed, rows wait in the outbox. */
  paused?: boolean;
}

export interface TickDeps {
  pool: Pool;
  adapter: CrmAdapter;
  settings: WorkerSettings;
  random?: () => number;
  onlyIds?: string[];
  /** Feature flag check (`lead-crm-delivery`), evaluated every tick. Absent means always enabled. */
  deliveryEnabled?: () => Promise<boolean>;
}

let pausedLogged = false;

/** One poll cycle: claim a batch, deliver each lead, record the outcome. */
export async function runTick(deps: TickDeps): Promise<TickResult> {
  const { pool, adapter, settings } = deps;
  const result: TickResult = { claimed: 0, delivered: 0, retried: 0, deadLettered: 0, lostLock: 0 };
  if (deps.deliveryEnabled && !(await deps.deliveryEnabled())) {
    // Kill switch: skip claiming. Leads keep being accepted by the web app and wait safely in the outbox.
    if (!pausedLogged) log('warn', 'delivery paused by flag', { flag: 'lead-crm-delivery' });
    pausedLogged = true;
    result.paused = true;
    return result;
  }
  if (pausedLogged) log('info', 'delivery resumed by flag', { flag: 'lead-crm-delivery' });
  pausedLogged = false;
  const rows = await claimBatch(pool, {
    workerId: settings.workerId,
    batch: settings.batch,
    lockTimeoutMs: settings.lockTimeoutMs,
    onlyIds: deps.onlyIds,
  });
  result.claimed = rows.length;

  await Promise.all(
    rows.map(async (row) => {
      const { submissionId } = row;
      const attemptNo = row.attempts + 1;
      const startedAt = new Date();
      const base = { submissionId, workerId: settings.workerId, attemptNo, startedAt };
      const lead = await loadLead(pool, submissionId);
      if (!lead) {
        // Cannot happen with the FK, but never loop forever on a broken row.
        await completeAttempt(pool, {
          ...base, outcome: 'rejected', crmResponseCode: null, crmExternalId: null,
          errorClass: 'missing_submission', next: 'dead_letter',
        });
        result.deadLettered++;
        return;
      }
      try {
        const res = await adapter.upsertLead(lead);
        const ok = await completeAttempt(pool, {
          ...base, outcome: 'success', crmResponseCode: res.httpStatus, crmExternalId: res.externalId,
          errorClass: null, next: 'delivered',
        });
        if (ok) {
          result.delivered++;
          log('info', 'lead delivered', { submissionId, attemptNo, crmStatus: res.httpStatus });
        } else {
          result.lostLock++;
          log('warn', 'lock lost, result discarded', { submissionId, attemptNo });
        }
      } catch (err) {
        const failure = classifyError(err);
        const exhausted = attemptNo >= settings.maxAttempts;
        const dead = !failure.retryable || exhausted;
        const delay = backoffDelayMs(attemptNo, settings.backoffBaseMs, settings.backoffCapMs, deps.random);
        const ok = await completeAttempt(pool, {
          ...base, outcome: failure.outcome, crmResponseCode: failure.httpStatus, crmExternalId: null,
          errorClass: failure.errorClass, next: dead ? 'dead_letter' : 'retry',
          nextAttemptAt: dead ? undefined : new Date(Date.now() + delay),
        });
        if (!ok) {
          result.lostLock++;
          log('warn', 'lock lost, result discarded', { submissionId, attemptNo });
          return;
        }
        const state: LeadState = dead ? 'dead_letter' : 'failed_retrying';
        if (dead) result.deadLettered++;
        else result.retried++;
        log(dead ? 'error' : 'warn', 'lead delivery failed', {
          submissionId, attemptNo, state, errorClass: failure.errorClass,
          reason: dead ? (failure.retryable ? 'attempts_exhausted' : 'permanent_rejection') : 'retryable',
          retryInMs: dead ? null : delay,
        });
      }
    }),
  );
  return result;
}

export interface WorkerLoop {
  /** Stop claiming and resolve once the in-flight tick has finished. */
  stop(): Promise<void>;
  done: Promise<void>;
}

export function startLoop(deps: TickDeps): WorkerLoop {
  let stopping = false;
  let wake: (() => void) | null = null;
  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      const t = setTimeout(resolve, ms);
      wake = () => {
        clearTimeout(t);
        resolve();
      };
    });

  const done = (async () => {
    while (!stopping) {
      try {
        const r = await runTick(deps);
        if (r.claimed > 0) log('info', 'tick', { ...r });
        // More due rows probably waiting: go again without sleeping.
        if (r.claimed >= deps.settings.batch && !stopping) continue;
      } catch (err) {
        log('error', 'tick failed', { errorClass: err instanceof Error ? err.name : 'unknown' });
      }
      if (!stopping) await sleep(deps.settings.pollMs);
    }
  })();

  return {
    done,
    async stop() {
      stopping = true;
      wake?.();
      await done;
    },
  };
}
