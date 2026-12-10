/* eslint-disable */
/**
 * Shared Next.js incremental cache (ISR pages, route handlers, fetch results) on Redis.
 * Wired through `cacheHandler` in next.config.ts (docs: node_modules/next/dist/docs/app/api-reference/config/next-config-js/incrementalCacheHandlerPath.md).
 *
 * Design (minimal, on purpose):
 *  - Entry key:  <prefix>:<deploymentId>:entry:<key>   (blue and green never read each other's pages)
 *  - Tag marker: <prefix>:tag:<tag> = timestamp of the last revalidation. NOT scoped by deployment,
 *    because the Directus Flow reaches only one color but the invalidation must hold for both.
 *  - An entry is a miss when any of its tags (or the soft tags of the request) was revalidated after
 *    the entry was written. This replaces a tag -> keys index: no sets to maintain, no unbounded growth.
 *  - Entries expire after CACHE_TTL_SECONDS (default 7 days); set Redis maxmemory-policy allkeys-lru.
 *  - Buffer and Map values (rscData, segmentData) are serialized explicitly.
 *  - Redis is a non-critical dependency. Every command has a hard timeout (REDIS_OP_TIMEOUT_MS, default 300) and
 *    a try/catch; a failure opens a short circuit breaker (REDIS_BREAKER_MS, default 5000) so later calls skip
 *    Redis and fail fast instead of waiting. Writes always go to the per-process Map too (write-through), so
 *    while Redis is down the pod keeps serving what it already rendered. Nothing is ever thrown into Next.
 *  - Tag revalidations are also recorded locally, so an entry invalidated during an outage stays a miss after Redis returns.
 *  - Failures are logged once per interval (REDIS_LOG_INTERVAL_MS, default 30000), never per request.
 *  - Without REDIS_URL the handler uses only the bounded process-local Map (same semantics, not shared).
 * Limit: revalidation is "blocking" (a stale entry becomes a miss) rather than stale-while-revalidate.
 * The 'use cache' directive is not used by this app, so `cacheHandlers` (plural) is not configured.
 */
const Redis = require('ioredis');

const PREFIX = process.env.CACHE_KEY_PREFIX || 'contactica:next';
const TTL = Number(process.env.CACHE_TTL_SECONDS || 7 * 24 * 3600);
const MAX_LOCAL = 500;
const OP_TIMEOUT = Number(process.env.REDIS_OP_TIMEOUT_MS || 300);
const BREAKER_MS = Number(process.env.REDIS_BREAKER_MS || 5000);
const LOG_INTERVAL = Number(process.env.REDIS_LOG_INTERVAL_MS || 30000);

let redis;
let breakerUntil = 0;
let lastLog = 0;

function logOnce(err) {
  const now = Date.now();
  if (now - lastLog < LOG_INTERVAL) return;
  lastLog = now;
  console.warn(JSON.stringify({ ts: new Date(now).toISOString(), level: 'warn', service: 'web', msg: 'cache_redis_degraded', error: err && err.name ? err.name : 'Error', fallback: 'process_memory' }));
}

function client() {
  if (redis !== undefined) return redis;
  const url = process.env.REDIS_URL;
  if (!url) return (redis = null);
  redis = new Redis(url, {
    maxRetriesPerRequest: 1,
    connectTimeout: 500,
    commandTimeout: OP_TIMEOUT,
    enableOfflineQueue: false,
    retryStrategy: (n) => Math.min(n * 200, 2000), // lazy reconnect in the background, capped
  });
  redis.on('error', logOnce);
  return redis;
}

/** Runs one Redis operation under a hard timeout. Returns undefined when Redis is absent, the breaker is open, or the call fails. */
async function viaRedis(fn) {
  const r = client();
  if (!r || Date.now() < breakerUntil) return undefined;
  let timer;
  try {
    return await Promise.race([
      fn(r),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Object.assign(new Error('redis timeout'), { name: 'TimeoutError' })), OP_TIMEOUT);
      }),
    ]);
  } catch (err) {
    breakerUntil = Date.now() + BREAKER_MS;
    logOnce(err);
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

const local = new Map();
const localTags = new Map();

function serialize(value) {
  return JSON.stringify(value, function (key, v) {
    const raw = this[key];
    if (Buffer.isBuffer(raw)) return { __t: 'buf', d: raw.toString('base64') };
    if (raw instanceof Map) return { __t: 'map', d: Array.from(raw.entries()) };
    return v;
  });
}

function deserialize(text) {
  return JSON.parse(text, (_k, v) => {
    if (v && typeof v === 'object' && v.__t === 'buf') return Buffer.from(v.d, 'base64');
    if (v && typeof v === 'object' && v.__t === 'map') return new Map(v.d);
    return v;
  });
}

function tagsOf(data, ctx) {
  const tags = new Set(ctx && Array.isArray(ctx.tags) ? ctx.tags : []);
  const header = data && data.headers && data.headers['x-next-cache-tags'];
  if (typeof header === 'string') header.split(',').forEach((t) => t && tags.add(t));
  return [...tags];
}

module.exports = class RedisCacheHandler {
  constructor() {
    this.deployment = process.env.NEXT_DEPLOYMENT_ID || 'default';
  }

  entryKey(key) {
    return `${PREFIX}:${this.deployment}:entry:${key}`;
  }

  async get(key, ctx = {}) {
    try {
      const k = this.entryKey(key);
      const text = await viaRedis((r) => r.get(k));
      let entry = text ? deserialize(text) : undefined;
      if (!entry) {
        entry = local.get(k); // Redis absent, down, or a miss: the process copy still counts
        if (entry && Date.now() - entry.lastModified > TTL * 1000) entry = undefined;
      }
      if (!entry) return null;
      const tags = [...new Set([...(entry.tags || []), ...(ctx.softTags || [])])];
      if (tags.length) {
        const remote = await viaRedis((r) => r.mget(tags.map((t) => `${PREFIX}:tag:${t}`)));
        const stamps = tags.map((t, i) => Math.max(Number(localTags.get(t) || 0), Number((remote && remote[i]) || 0)));
        if (stamps.some((s) => s > entry.lastModified)) return null;
      }
      return { value: entry.value, lastModified: entry.lastModified };
    } catch (err) {
      logOnce(err);
      return null;
    }
  }

  async set(key, data, ctx = {}) {
    if (data === null || data === undefined) return;
    try {
      const entry = { value: data, tags: tagsOf(data, ctx), lastModified: Date.now() };
      const k = this.entryKey(key);
      local.set(k, entry);
      if (local.size > MAX_LOCAL) local.delete(local.keys().next().value);
      const text = serialize(entry);
      await viaRedis((r) => r.set(k, text, 'EX', TTL));
    } catch (err) {
      logOnce(err); /* a cache write failure is not a request failure */
    }
  }

  async revalidateTag(tags) {
    try {
      const list = Array.isArray(tags) ? tags : [tags];
      const now = String(Date.now());
      for (const t of list) localTags.set(t, now);
      await viaRedis((r) => {
        const pipe = r.pipeline();
        for (const t of list) pipe.set(`${PREFIX}:tag:${t}`, now, 'EX', TTL);
        return pipe.exec();
      });
    } catch (err) {
      logOnce(err); /* the periodic reconcile job from the rendering doc covers a missed remote invalidation */
    }
  }

  resetRequestCache() {}

  /** Test hook: replaces the Redis client and resets breaker and log throttle. */
  static __setClientForTest(c) {
    redis = c;
    breakerUntil = 0;
    lastLog = 0;
  }
};
