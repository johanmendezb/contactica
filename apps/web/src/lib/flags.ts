import { initFlags, isEnabled, type FlagLogger } from '@contactica/feature-flags';
import { unstable_cache } from 'next/cache';
import { log } from './log';
import { getRedis } from './redis';

/**
 * Server-side flag evaluation (ADR-0014). Locally the provider reads runtime overrides from Redis; in production
 * the Azure App Configuration provider replaces it. Results are cached under the tags `flags` and `flag:<key>`,
 * so a toggle reaches ISR pages through revalidateTag (POST /api/flags/changed), never through a client flicker.
 */
const logger: FlagLogger = (msg, fields) => log('warn', msg, fields);

let ready: Promise<void> | null = null;
export function ensureFlags(): Promise<void> {
  ready ??= initFlags({ redis: getRedis(), cacheTtlMs: 1000, logger });
  return ready;
}

export function flagEnabled(key: string): Promise<boolean> {
  return unstable_cache(
    async () => {
      await ensureFlags();
      return isEnabled(key);
    },
    ['flag', key],
    { tags: ['flags', `flag:${key}`], revalidate: 300 },
  )();
}
