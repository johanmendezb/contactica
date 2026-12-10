import { createHash } from 'node:crypto';
import { getRedis } from './redis';

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

const memory = new Map<string, { count: number; resetAt: number }>();

const REDIS_TIMEOUT_MS = 300;
/** Redis is non-critical: a call slower than this counts as a failure and the caller falls back to memory. */
function withTimeout<T>(p: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('redis timeout')), REDIS_TIMEOUT_MS);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

export function clientKey(headers: Headers): string {
  const ip = headers.get('x-azure-clientip') ?? headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? headers.get('x-real-ip') ?? 'unknown';
  // Only a hash is stored or logged: an IP address is personal data.
  return createHash('sha256').update(ip).digest('hex').slice(0, 24);
}

/**
 * Fixed window per client hash. Redis INCR + EXPIRE is shared by every pod; if Redis is absent or
 * failing the limiter degrades to a per-process window instead of rejecting visitors.
 */
export async function rateLimit(key: string, limit = Number(process.env.RATE_LIMIT_MAX ?? 20), windowSeconds = 60): Promise<RateLimitResult> {
  const now = Date.now();
  const windowId = Math.floor(now / (windowSeconds * 1000));
  const retryAfterSeconds = windowSeconds - Math.floor((now / 1000) % windowSeconds);
  const redis = getRedis();
  if (redis) {
    try {
      const redisKey = `contactica:rl:leads:${key}:${windowId}`;
      const count = await withTimeout(redis.incr(redisKey));
      if (count === 1) await withTimeout(redis.expire(redisKey, windowSeconds + 5));
      return { allowed: count <= limit, retryAfterSeconds };
    } catch {
      /* fall through to the in-memory window */
    }
  }
  const memKey = `${key}:${windowId}`;
  const entry = memory.get(memKey) ?? { count: 0, resetAt: now + windowSeconds * 1000 };
  entry.count += 1;
  memory.set(memKey, entry);
  if (memory.size > 5000) for (const [k, v] of memory) if (v.resetAt < now) memory.delete(k);
  return { allowed: entry.count <= limit, retryAfterSeconds };
}

export function resetRateLimitMemory(): void {
  memory.clear();
}
