import { OpenFeature, type EvaluationContext, type Provider } from '@openfeature/server-sdk';
import { RegistryDefaultsProvider, RegistryRedisProvider, type OverrideStore } from './providers.js';
import { loadRegistry, type Registry } from './registry.js';

export * from './providers.js';
export * from './registry.js';

export type FlagContext = EvaluationContext;
export type FlagLogger = (msg: string, fields: Record<string, unknown>) => void;

interface State {
  registry: Registry;
  logger: FlagLogger;
  warned: Set<string>;
}
let state: State | null = null;
const DOMAIN = 'contactica';

const defaultLogger: FlagLogger = (msg, fields) =>
  console.warn(JSON.stringify({ ts: new Date().toISOString(), level: 'warn', msg, ...fields }));

export interface InitOptions {
  registry?: Registry;
  provider?: Provider;
  /** Redis-like client for runtime overrides (local/CI). Ignored when `provider` is given. */
  redis?: OverrideStore | null;
  cacheTtlMs?: number;
  logger?: FlagLogger;
}

/** Wires OpenFeature once per process. Safe to call again (replaces provider, resets the log-once memory). */
export async function initFlags(opts: InitOptions = {}): Promise<void> {
  const registry = opts.registry ?? loadRegistry();
  const provider =
    opts.provider ??
    (opts.redis ? new RegistryRedisProvider({ registry, redis: opts.redis, cacheTtlMs: opts.cacheTtlMs }) : new RegistryDefaultsProvider(registry));
  await OpenFeature.setProviderAndWait(DOMAIN, provider);
  state = { registry, logger: opts.logger ?? defaultLogger, warned: new Set() };
}

export function getRegistry(): Registry {
  if (!state) throw new Error('initFlags() was not called');
  return state.registry;
}

/**
 * Evaluates a boolean flag. Fail-safe: when the provider errors (outage, unknown key, malformed value) the
 * registry default is returned and the problem is logged once per key, never on every request.
 */
export async function isEnabled(key: string, ctx: FlagContext = {}): Promise<boolean> {
  if (!state) await initFlags();
  const s = state as State;
  const def = s.registry.get(key);
  if (!def) {
    warnOnce(s, key, 'flag_not_in_registry', {});
    return false; // unknown flag: the safest value is OFF
  }
  try {
    const details = await OpenFeature.getClient(DOMAIN).getBooleanDetails(key, def.default, ctx);
    if (details.errorCode) {
      warnOnce(s, key, 'flag_provider_error', { errorCode: details.errorCode });
      return def.default;
    }
    return details.value;
  } catch (err) {
    warnOnce(s, key, 'flag_provider_error', { error: err instanceof Error ? err.name : 'unknown' });
    return def.default;
  }
}

function warnOnce(s: State, key: string, msg: string, fields: Record<string, unknown>): void {
  const id = `${msg}:${key}`;
  if (s.warned.has(id)) return;
  s.warned.add(id);
  s.logger(msg, { flag: key, fallback: 'registry_default', ...fields });
}

export async function closeFlags(): Promise<void> {
  state = null;
  await OpenFeature.clearProviders();
}
