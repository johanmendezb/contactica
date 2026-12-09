export interface WorkerConfig {
  databaseUrl: string;
  crmBaseUrl: string;
  crmApiKey: string;
  pollMs: number;
  batch: number;
  maxAttempts: number;
  backoffBaseMs: number;
  backoffCapMs: number;
  crmTimeoutMs: number;
  lockTimeoutMs: number;
  healthPort: number;
  workerId: string;
  /** Optional: runtime flag overrides (local and CI provider). Empty uses registry defaults. */
  redisUrl: string;
}

function num(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${name} must be a non-negative number`);
  return n;
}

function required(env: NodeJS.ProcessEnv, name: string): string {
  const v = env[name];
  if (!v) throw new Error(`${name} is required`);
  return v;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): WorkerConfig {
  return {
    databaseUrl: required(env, 'WORKER_DATABASE_URL'),
    crmBaseUrl: env.CRM_BASE_URL ?? 'http://localhost:4010',
    crmApiKey: required(env, 'CRM_API_KEY'),
    pollMs: num(env, 'WORKER_POLL_MS', 2000),
    batch: num(env, 'WORKER_BATCH', 10),
    maxAttempts: num(env, 'WORKER_MAX_ATTEMPTS', 8),
    backoffBaseMs: num(env, 'WORKER_BACKOFF_BASE_MS', 5000),
    backoffCapMs: num(env, 'WORKER_BACKOFF_CAP_MS', 600_000),
    crmTimeoutMs: num(env, 'WORKER_CRM_TIMEOUT_MS', 5000),
    lockTimeoutMs: num(env, 'WORKER_LOCK_TIMEOUT_MS', 5 * 60_000),
    healthPort: num(env, 'WORKER_HEALTH_PORT', 4020),
    redisUrl: env.REDIS_URL ?? '',
    workerId: env.WORKER_ID ?? `${env.HOSTNAME ?? 'worker'}-${process.pid}`,
  };
}
