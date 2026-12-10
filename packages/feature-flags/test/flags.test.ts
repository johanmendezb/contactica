import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolve } from 'node:path';
import {
  AzureAppConfigProvider,
  OVERRIDES_KEY,
  closeFlags,
  initFlags,
  isEnabled,
  loadRegistry,
  parseRegistry,
  type OverrideStore,
} from '../src/index.js';

const registry = loadRegistry(resolve(import.meta.dirname, '../../../flags/flags.yaml'));
const store = (values: Record<string, string> | Error): OverrideStore & { calls: number } => ({
  calls: 0,
  async hgetall(key: string) {
    this.calls++;
    expect(key).toBe(OVERRIDES_KEY);
    if (values instanceof Error) throw values;
    return values;
  },
});

afterEach(async () => closeFlags());

describe('registry', () => {
  it('declares the three initial flags with defaults and an off behavior', () => {
    expect([...registry.keys()].sort()).toEqual(['lead-crm-delivery', 'lead-form-v2', 'third-party-tags']);
    expect(registry.get('lead-crm-delivery')?.default).toBe(true);
    expect(registry.get('lead-form-v2')?.default).toBe(false);
    expect(registry.get('third-party-tags')?.default).toBe(true);
    for (const f of registry.values()) expect(f.off_behavior.length).toBeGreaterThan(10);
  });
  it('parses an empty document to an empty registry', () => {
    expect(parseRegistry('').size).toBe(0);
  });
});

describe.each([
  ['lead-crm-delivery', true],
  ['lead-form-v2', false],
  ['third-party-tags', true],
])('flag %s (registry default %s)', (key, def) => {
  it('returns the registry default without overrides', async () => {
    await initFlags({ registry, redis: store({}) });
    expect(await isEnabled(key)).toBe(def);
  });
  it('is ON when the override says on', async () => {
    await initFlags({ registry, redis: store({ [key]: 'on' }), cacheTtlMs: 0 });
    expect(await isEnabled(key)).toBe(true);
  });
  it('is OFF when the override says off', async () => {
    await initFlags({ registry, redis: store({ [key]: 'off' }), cacheTtlMs: 0 });
    expect(await isEnabled(key)).toBe(false);
  });
});

describe('override precedence and caching', () => {
  it('an override beats the default, other flags keep theirs, junk values are ignored', async () => {
    await initFlags({ registry, redis: store({ 'lead-form-v2': 'on', 'third-party-tags': 'maybe' }), cacheTtlMs: 0 });
    expect(await isEnabled('lead-form-v2')).toBe(true);
    expect(await isEnabled('third-party-tags')).toBe(true);
    expect(await isEnabled('lead-crm-delivery')).toBe(true);
  });
  it('a toggle is seen without restart once the short cache expires', async () => {
    const values: Record<string, string> = {};
    let t = 0;
    const { RegistryRedisProvider } = await import('../src/index.js');
    const provider = new RegistryRedisProvider({ registry, redis: { hgetall: async () => ({ ...values }) }, cacheTtlMs: 1000, now: () => t });
    await initFlags({ registry, provider });
    expect(await isEnabled('lead-crm-delivery')).toBe(true);
    values['lead-crm-delivery'] = 'off';
    expect(await isEnabled('lead-crm-delivery')).toBe(true); // still cached
    t = 1500;
    expect(await isEnabled('lead-crm-delivery')).toBe(false);
  });
  it('reads Redis once per cache window, not once per evaluation', async () => {
    const s = store({});
    await initFlags({ registry, redis: s, cacheTtlMs: 60_000 });
    await Promise.all([isEnabled('lead-form-v2'), isEnabled('third-party-tags'), isEnabled('lead-crm-delivery')]);
    expect(s.calls).toBe(1);
  });
});

describe('fail-safe', () => {
  it('provider failure returns the registry default and logs once per flag', async () => {
    const logger = vi.fn();
    await initFlags({ registry, redis: store(new Error('redis down')), cacheTtlMs: 0, logger });
    expect(await isEnabled('lead-crm-delivery')).toBe(true);
    expect(await isEnabled('lead-form-v2')).toBe(false);
    expect(await isEnabled('lead-crm-delivery')).toBe(true);
    expect(logger).toHaveBeenCalledTimes(2);
    expect(logger.mock.calls[0]?.[0]).toBe('flag_provider_error');
  });
  it('the Azure provider stub without a client fails safe to the registry default', async () => {
    const logger = vi.fn();
    await initFlags({ registry, provider: new AzureAppConfigProvider(), logger });
    expect(await isEnabled('third-party-tags')).toBe(true);
    expect(logger).toHaveBeenCalledTimes(1);
  });
  it('the Azure provider reads the enabled field when a client is wired', async () => {
    const client = { getConfigurationSetting: async () => ({ value: JSON.stringify({ id: 'x', enabled: false }) }) };
    await initFlags({ registry, provider: new AzureAppConfigProvider(client) });
    expect(await isEnabled('third-party-tags')).toBe(false);
  });
  it('an unknown flag is OFF and logged once', async () => {
    const logger = vi.fn();
    await initFlags({ registry, logger });
    expect(await isEnabled('not-in-registry')).toBe(false);
    expect(await isEnabled('not-in-registry')).toBe(false);
    expect(logger).toHaveBeenCalledTimes(1);
  });
  it('without Redis the registry defaults apply', async () => {
    await initFlags({ registry });
    expect(await isEnabled('lead-form-v2')).toBe(false);
  });
});

describe('Redis outage', () => {
  it('a hanging Redis times out fast and returns the registry default', async () => {
    const hanging: OverrideStore = { hgetall: () => new Promise(() => undefined) };
    const { RegistryRedisProvider } = await import('../src/index.js');
    const provider = new RegistryRedisProvider({ registry, redis: hanging, timeoutMs: 20 });
    await initFlags({ registry, provider, logger: vi.fn() });
    const started = Date.now();
    expect(await isEnabled('lead-crm-delivery')).toBe(true);
    expect(await isEnabled('lead-form-v2')).toBe(false);
    expect(Date.now() - started).toBeLessThan(500);
  });
  it('after a failure it does not hit Redis again within the cache window, then recovers', async () => {
    let t = 0;
    let down = true;
    const calls = { n: 0 };
    const redis: OverrideStore = {
      hgetall: async () => {
        calls.n++;
        if (down) throw new Error('ECONNREFUSED');
        return { 'lead-form-v2': 'on' };
      },
    };
    const { RegistryRedisProvider } = await import('../src/index.js');
    await initFlags({ registry, provider: new RegistryRedisProvider({ registry, redis, cacheTtlMs: 1000, now: () => t }), logger: vi.fn() });
    expect(await isEnabled('lead-form-v2')).toBe(false);
    expect(await isEnabled('lead-form-v2')).toBe(false);
    expect(calls.n).toBe(1);
    down = false;
    t = 1500;
    expect(await isEnabled('lead-form-v2')).toBe(true);
  });
});
