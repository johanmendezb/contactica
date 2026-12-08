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
 *  - Redis errors are swallowed: a cache outage must be a miss, never a failed request.
 *  - Without REDIS_URL the handler uses a bounded process-local Map (same semantics, not shared).
 * Limit: revalidation is "blocking" (a stale entry becomes a miss) rather than stale-while-revalidate.
 * The 'use cache' directive is not used by this app, so `cacheHandlers` (plural) is not configured.
 */
const Redis = require('ioredis');

const PREFIX = process.env.CACHE_KEY_PREFIX || 'contactica:next';
const TTL = Number(process.env.CACHE_TTL_SECONDS || 7 * 24 * 3600);
const MAX_LOCAL = 500;

let redis;
function client() {
  if (redis !== undefined) return redis;
  const url = process.env.REDIS_URL;
  if (!url) return (redis = null);
  redis = new Redis(url, { maxRetriesPerRequest: 1, connectTimeout: 1000, commandTimeout: 1000, enableOfflineQueue: false });
  redis.on('error', () => {});
  return redis;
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
    const r = client();
    let entry;
    try {
      if (r) {
        const text = await r.get(this.entryKey(key));
        entry = text ? deserialize(text) : undefined;
      } else {
        entry = local.get(this.entryKey(key));
      }
      if (!entry) return null;
      const tags = [...new Set([...(entry.tags || []), ...(ctx.softTags || [])])];
      if (tags.length) {
        const stamps = r ? await r.mget(tags.map((t) => `${PREFIX}:tag:${t}`)) : tags.map((t) => localTags.get(t));
        if (stamps.some((s) => s && Number(s) > entry.lastModified)) return null;
      }
      return { value: entry.value, lastModified: entry.lastModified };
    } catch {
      return null;
    }
  }

  async set(key, data, ctx = {}) {
    if (data === null || data === undefined) return;
    const entry = { value: data, tags: tagsOf(data, ctx), lastModified: Date.now() };
    const r = client();
    try {
      if (r) {
        await r.set(this.entryKey(key), serialize(entry), 'EX', TTL);
      } else {
        local.set(this.entryKey(key), entry);
        if (local.size > MAX_LOCAL) local.delete(local.keys().next().value);
      }
    } catch {
      /* a cache write failure is not a request failure */
    }
  }

  async revalidateTag(tags) {
    const list = Array.isArray(tags) ? tags : [tags];
    const now = String(Date.now());
    const r = client();
    try {
      if (r) {
        const pipe = r.pipeline();
        for (const t of list) pipe.set(`${PREFIX}:tag:${t}`, now, 'EX', TTL);
        await pipe.exec();
      } else {
        for (const t of list) localTags.set(t, now);
      }
    } catch {
      /* swallowed on purpose; the periodic reconcile job from the rendering doc covers a missed invalidation */
    }
  }

  resetRequestCache() {}
};
