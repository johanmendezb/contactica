import Redis from 'ioredis';
import { env } from './env';
import { log } from './log';

let client: Redis | null | undefined;
let lastLog = 0;
const LOG_INTERVAL_MS = 30_000;

/**
 * Shared client, or null when REDIS_URL is not set. Redis is a non-critical dependency: commands fail fast
 * (no offline queue, 300 ms timeout, one retry) and callers fall back (rate limiter to memory, flags to the
 * registry defaults). Errors are logged once per interval, not per request.
 */
export function getRedis(): Redis | null {
  if (client !== undefined) return client;
  const url = env.redisUrl();
  if (!url) return (client = null);
  client = new Redis(url, {
    maxRetriesPerRequest: 1,
    connectTimeout: 500,
    commandTimeout: 300,
    enableOfflineQueue: false,
    retryStrategy: (n) => Math.min(n * 200, 2000),
  });
  client.on('error', (err) => {
    const now = Date.now();
    if (now - lastLog < LOG_INTERVAL_MS) return;
    lastLog = now;
    log('warn', 'redis_error', { error: err.name, fallback: 'memory_or_registry_defaults' });
  });
  return client;
}
