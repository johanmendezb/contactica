import {
  ErrorCode,
  StandardResolutionReasons,
  type EvaluationContext,
  type FlagValue,
  type JsonValue,
  type Provider,
  type ResolutionDetails,
} from '@openfeature/server-sdk';
import type { Registry } from './registry.js';

/** Minimal Redis surface the local provider needs (ioredis satisfies it). */
export interface OverrideStore {
  hgetall(key: string): Promise<Record<string, string>>;
}

export const OVERRIDES_KEY = 'flags:overrides';

const parseOverride = (raw: string | undefined): boolean | undefined => {
  const v = raw?.trim().toLowerCase();
  if (v === 'on' || v === 'true' || v === '1') return true;
  if (v === 'off' || v === 'false' || v === '0') return false;
  return undefined;
};

class UnsupportedTypeError extends Error {}

abstract class BooleanOnlyProvider implements Provider {
  abstract readonly metadata: { name: string };
  readonly runsOn = 'server' as const;
  protected abstract resolveBoolean(flagKey: string, defaultValue: boolean): Promise<ResolutionDetails<boolean>>;

  resolveBooleanEvaluation(flagKey: string, defaultValue: boolean, _ctx: EvaluationContext): Promise<ResolutionDetails<boolean>> {
    return this.resolveBoolean(flagKey, defaultValue);
  }
  // Only boolean flags exist in the registry: other types are a programming error, so they report an error.
  resolveStringEvaluation(_k: string, d: string): Promise<ResolutionDetails<string>> {
    return Promise.resolve({ value: d, reason: StandardResolutionReasons.ERROR, errorCode: ErrorCode.TYPE_MISMATCH });
  }
  resolveNumberEvaluation(_k: string, d: number): Promise<ResolutionDetails<number>> {
    return Promise.resolve({ value: d, reason: StandardResolutionReasons.ERROR, errorCode: ErrorCode.TYPE_MISMATCH });
  }
  resolveObjectEvaluation<T extends JsonValue>(_k: string, d: T): Promise<ResolutionDetails<T>> {
    return Promise.resolve({ value: d, reason: StandardResolutionReasons.ERROR, errorCode: ErrorCode.TYPE_MISMATCH });
  }
}

export interface RegistryRedisProviderOptions {
  registry: Registry;
  redis: OverrideStore;
  /** How long one read of the overrides is reused. Short, so a toggle takes effect within about a second. */
  cacheTtlMs?: number;
  /** Hard timeout for one read of the overrides. A slower Redis counts as down. Default 300 ms. */
  timeoutMs?: number;
  now?: () => number;
}

/**
 * Local and CI provider. Value = Redis override if present, else the registry default. Mimics what Azure
 * App Configuration does in production: a toggle written at runtime is seen without a restart or a deploy.
 * Fail-safe: a Redis error or timeout resolves to the registry default (reason ERROR, so isEnabled logs it once)
 * and is remembered for one cache TTL, so an outage costs one failed call per second, not one per evaluation.
 */
export class RegistryRedisProvider extends BooleanOnlyProvider {
  readonly metadata = { name: 'registry-redis' };
  private cache: { at: number; values: Promise<Record<string, string>> } | null = null;
  private readonly ttl: number;
  private readonly now: () => number;
  private readonly timeoutMs: number;
  private failedAt = -Infinity;

  constructor(private readonly opts: RegistryRedisProviderOptions) {
    super();
    this.ttl = opts.cacheTtlMs ?? 1000;
    this.timeoutMs = opts.timeoutMs ?? 300;
    this.now = opts.now ?? Date.now;
  }

  private async overrides(): Promise<Record<string, string>> {
    const t = this.now();
    if (this.cache && t - this.cache.at < this.ttl) return this.cache.values;
    if (t - this.failedAt < Math.max(this.ttl, 1)) throw new Error('flag overrides unavailable (recent failure)');
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('flag overrides read timed out')), this.timeoutMs);
    });
    // the in-flight promise is shared by concurrent callers
    const values = Promise.race([Promise.resolve().then(() => this.opts.redis.hgetall(OVERRIDES_KEY)), timeout]).finally(() => clearTimeout(timer));
    this.cache = { at: t, values };
    values.catch(() => {
      this.failedAt = t;
      if (this.cache?.values === values) this.cache = null; // never cache a failure as a value
    });
    return values;
  }

  protected async resolveBoolean(flagKey: string, defaultValue: boolean): Promise<ResolutionDetails<boolean>> {
    const def = this.opts.registry.get(flagKey);
    if (!def) return { value: defaultValue, reason: StandardResolutionReasons.ERROR, errorCode: ErrorCode.FLAG_NOT_FOUND };
    let raw: string | undefined;
    try {
      raw = (await this.overrides())[flagKey];
    } catch {
      return { value: def.default, reason: StandardResolutionReasons.ERROR, errorCode: ErrorCode.GENERAL, variant: def.default ? 'on' : 'off' };
    }
    const override = parseOverride(raw);
    if (override !== undefined) return { value: override, reason: StandardResolutionReasons.TARGETING_MATCH, variant: override ? 'on' : 'off' };
    return { value: def.default, reason: StandardResolutionReasons.DEFAULT, variant: def.default ? 'on' : 'off' };
  }
}

/** Static provider: registry defaults only (tests, builds, no Redis configured). */
export class RegistryDefaultsProvider extends BooleanOnlyProvider {
  readonly metadata = { name: 'registry-defaults' };
  constructor(private readonly registry: Registry) {
    super();
  }
  protected resolveBoolean(flagKey: string, defaultValue: boolean): Promise<ResolutionDetails<boolean>> {
    const def = this.registry.get(flagKey);
    if (!def) return Promise.resolve({ value: defaultValue, reason: StandardResolutionReasons.ERROR, errorCode: ErrorCode.FLAG_NOT_FOUND });
    return Promise.resolve({ value: def.default, reason: StandardResolutionReasons.DEFAULT, variant: def.default ? 'on' : 'off' });
  }
}

/** The App Configuration client surface we need (subset of @azure/app-configuration, which is not installed locally). */
export interface AppConfigurationLike {
  getConfigurationSetting(id: { key: string; label?: string }): Promise<{ value?: string }>;
}

/**
 * Production provider (STUB). Reads the feature flag `.appconfig.featureflag/<key>` from Azure App Configuration.
 * TODO(provider): the provider-hosted resource and the narrow RBAC role are agreed in the RACI (ADR-0014).
 * TODO(verify): confirm in the provider's subscription: feature flag key prefix and JSON shape (`enabled`),
 * refresh interval, and the Event Grid event (Microsoft.AppConfiguration.KeyValueModified) that calls /api/flags/changed.
 * Until then it throws, so isEnabled() falls back to the registry default and logs once.
 */
export class AzureAppConfigProvider extends BooleanOnlyProvider {
  readonly metadata = { name: 'azure-app-configuration' };
  constructor(private readonly client?: AppConfigurationLike) {
    super();
  }
  protected async resolveBoolean(flagKey: string): Promise<ResolutionDetails<boolean>> {
    if (!this.client) throw new UnsupportedTypeError('AzureAppConfigProvider is a stub: no client wired (TODO)');
    const setting = await this.client.getConfigurationSetting({ key: `.appconfig.featureflag/${flagKey}` });
    const enabled = (JSON.parse(setting.value ?? '{}') as { enabled?: boolean }).enabled;
    if (typeof enabled !== 'boolean') throw new Error('malformed feature flag value');
    return { value: enabled, reason: StandardResolutionReasons.STATIC, variant: enabled ? 'on' : 'off' };
  }
}

export type { FlagValue };
