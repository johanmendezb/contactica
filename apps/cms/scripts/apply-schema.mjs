#!/usr/bin/env node
// Applies schema/snapshot.yaml to the target Directus: POST /schema/diff then /schema/apply.
// Idempotent: when the target already matches, the diff is empty and nothing is applied.
// Needs an admin login; in production the provider runs this with its own credentials.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import YAML from 'yaml';
import { connect, repoRoot, waitForDirectus } from './lib.mjs';

const file = process.argv[2] ?? join(repoRoot, 'apps/cms/schema/snapshot.yaml');
const snapshot = YAML.parse(readFileSync(file, 'utf8'));

const d = await connect();
await waitForDirectus(d.base);
const diff = await d.post('/schema/diff', snapshot);
if (!diff || !diff.diff) {
  console.log('schema: already up to date');
} else {
  const { collections = [], fields = [], relations = [] } = diff.diff;
  await d.post('/schema/apply', diff);
  console.log(`schema: applied (${collections.length} collections, ${fields.length} fields, ${relations.length} relations in diff)`);
}
