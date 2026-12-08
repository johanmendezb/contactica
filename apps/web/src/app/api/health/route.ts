import { directusPing } from '@/lib/directus';
import { pingLeadsDb } from '@/lib/leads-db';
import { getRedis } from '@/lib/redis';

export const dynamic = 'force-dynamic';

/**
 * ?probe=live: process is up, no dependency touched (liveness).
 * default: readiness. The leads database is required (503 when down). Directus down is reported as
 * "degraded" with 200 because cached pages and the lead form still work without it (see
 * docs/40-architecture/rendering-and-caching.md); set HEALTH_REQUIRE_DIRECTUS=true to make it fatal.
 */
export async function GET(request: Request): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store' };
  if (new URL(request.url).searchParams.get('probe') === 'live') {
    return Response.json({ status: 'ok' }, { headers });
  }
  const redis = getRedis();
  const [leadsDb, directus, redisOk] = await Promise.all([
    pingLeadsDb(),
    directusPing(),
    redis ? redis.ping().then(() => true, () => false) : Promise.resolve(null),
  ]);
  const requireDirectus = process.env.HEALTH_REQUIRE_DIRECTUS === 'true';
  const ready = leadsDb && (!requireDirectus || directus);
  const status = !ready ? 'unavailable' : directus ? 'ok' : 'degraded';
  return Response.json({ status, checks: { leadsDb, directus, redis: redisOk } }, { status: ready ? 200 : 503, headers });
}
