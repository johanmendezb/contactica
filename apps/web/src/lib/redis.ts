import Redis from 'ioredis';
import { env } from './env';
import { log } from './log';

let client: Redis | null | undefined;

/** Shared client, or null when REDIS_URL is not set. Commands time out after 500 ms so a Redis outage never blocks a request. */
export function getRedis(): Redis | null {
  if (client !== undefined) return client;
  const url = env.redisUrl();
  if (!url) return (client = null);
  client = new Redis(url, { maxRetriesPerRequest: 1, connectTimeout: 1000, commandTimeout: 500, enableOfflineQueue: true });
  client.on('error', (err) => log('warn', 'redis_error', { error: err.name }));
  return client;
}
