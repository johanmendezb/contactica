#!/usr/bin/env node
// Writes schema/snapshot.yaml from the running Directus container with the official CLI.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from './lib.mjs';

const run = (...args) =>
  execFileSync('docker', ['compose', 'exec', '-T', 'directus', ...args], { cwd: repoRoot, encoding: 'utf8' });

run('node', 'cli.js', 'schema', 'snapshot', '--yes', '/tmp/snapshot.yaml');
const yaml = run('cat', '/tmp/snapshot.yaml');
const out = join(repoRoot, 'apps/cms/schema/snapshot.yaml');
writeFileSync(out, yaml);
console.log(`wrote ${out} (${yaml.split('\n').length} lines)`);
