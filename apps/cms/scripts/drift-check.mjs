#!/usr/bin/env node
// Drift check: the schema of the running Directus must equal the committed snapshot.
// Uses the same POST /schema/diff the apply script uses: an empty diff means no drift.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import YAML from 'yaml';
import { connect, repoRoot, waitForDirectus } from './lib.mjs';

const snapshot = YAML.parse(readFileSync(join(repoRoot, 'apps/cms/schema/snapshot.yaml'), 'utf8'));
const d = await connect();
await waitForDirectus(d.base);
const diff = await d.post('/schema/diff', snapshot);
if (!diff || !diff.diff) {
  console.log('cms drift-check: no drift, running Directus matches apps/cms/schema/snapshot.yaml');
} else {
  const { collections = [], fields = [], relations = [] } = diff.diff;
  console.error(`cms drift-check: DRIFT (${collections.length} collections, ${fields.length} fields, ${relations.length} relations differ)`);
  process.exit(1);
}
