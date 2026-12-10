import { initFlags, isEnabled } from '@contactica/feature-flags';
import { Redis } from 'ioredis';
import pg from 'pg';
import { HttpCrmAdapter } from './adapter.js';
import { loadConfig } from './config.js';
import { createHealthServer } from './health.js';
import { log, type LogFields } from './log.js';
import { startLoop } from './worker.js';

const config = loadConfig();
const pool = new pg.Pool({ connectionString: config.databaseUrl, max: config.batch + 2 });
pool.on('error', () => log('error', 'idle pool client error'));

const adapter = new HttpCrmAdapter(config.crmBaseUrl, config.crmApiKey, config.crmTimeoutMs);
const health = createHealthServer(pool);
health.listen(config.healthPort, () =>
  log('info', 'lead-worker started', {
    workerId: config.workerId,
    healthPort: config.healthPort,
    batch: config.batch,
    maxAttempts: config.maxAttempts,
  }),
);
// Feature flags (ADR-0014): runtime overrides come from Redis locally; without REDIS_URL the registry defaults apply.
const redis = config.redisUrl
  ? new Redis(config.redisUrl, { maxRetriesPerRequest: 1, connectTimeout: 500, commandTimeout: 300, enableOfflineQueue: false, retryStrategy: (n) => Math.min(n * 200, 2000) })
  : null;
redis?.on('error', () => undefined); // an unreachable Redis falls back to registry defaults (logged once by the flags package)
await initFlags({ redis, cacheTtlMs: 1000, logger: (msg, fields) => log('warn', msg, fields as LogFields) });
const loop = startLoop({ pool, adapter, settings: config, deliveryEnabled: () => isEnabled('lead-crm-delivery') });

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  log('info', 'shutdown requested', { signal });
  await loop.stop(); // finishes the in-flight batch, claims nothing new
  health.close();
  await pool.end();
  redis?.disconnect();
  log('info', 'shutdown complete');
  process.exit(0);
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
