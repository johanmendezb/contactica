import pg from 'pg';
import { HttpCrmAdapter } from './adapter.js';
import { loadConfig } from './config.js';
import { createHealthServer } from './health.js';
import { log } from './log.js';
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
const loop = startLoop({ pool, adapter, settings: config });

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  log('info', 'shutdown requested', { signal });
  await loop.stop(); // finishes the in-flight batch, claims nothing new
  health.close();
  await pool.end();
  log('info', 'shutdown complete');
  process.exit(0);
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
