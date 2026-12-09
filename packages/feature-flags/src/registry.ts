import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parse } from 'yaml';

export type FlagType = 'release' | 'ops-kill-switch' | 'experiment' | 'permission';

export interface FlagDefinition {
  key: string;
  type: FlagType;
  owner: string;
  description: string;
  default: boolean;
  off_behavior: string;
  needs_special_handling: { required: boolean; notes: string };
  affects_cache: boolean;
  cache_tags: string[];
  created: string;
  expires: string | null;
  removal_ticket: string | null;
}

export type Registry = Map<string, FlagDefinition>;

export function parseRegistry(yamlText: string): Registry {
  const doc = parse(yamlText) as { flags?: FlagDefinition[] } | null;
  const registry: Registry = new Map();
  for (const flag of doc?.flags ?? []) registry.set(flag.key, flag);
  return registry;
}

/** Finds flags/flags.yaml: FLAGS_REGISTRY_PATH, else the nearest flags/flags.yaml walking up from the working directory. */
export function findRegistryPath(env: NodeJS.ProcessEnv = process.env, cwd = process.cwd()): string {
  if (env.FLAGS_REGISTRY_PATH) return env.FLAGS_REGISTRY_PATH;
  let dir = cwd;
  for (;;) {
    const candidate = resolve(dir, 'flags/flags.yaml');
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) throw new Error('flags/flags.yaml not found (set FLAGS_REGISTRY_PATH)');
    dir = parent;
  }
}

export function loadRegistry(path = findRegistryPath()): Registry {
  return parseRegistry(readFileSync(path, 'utf8'));
}
