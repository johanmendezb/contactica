import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';

// Test-only cleanup of the rows the integration tests insert (site = 'test').
// It connects as the schema owner (the Flyway role) because lead_app and lead_worker must never
// have DELETE. Production roles are untouched; if the owner credentials are missing, it does nothing.
function loadEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  const envFile = resolve(import.meta.dirname, '../../../.env');
  if (existsSync(envFile)) {
    for (const line of readFileSync(envFile, 'utf8').split('\n')) {
      const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
      if (m && env[m[1] as string] === undefined) env[m[1] as string] = m[2] as string;
    }
  }
  return env;
}

async function cleanup(): Promise<void> {
  const env = loadEnv();
  const base = env.LEADS_DATABASE_URL;
  const password = env.FLYWAY_DB_PASSWORD;
  if (!base || !password) return;
  const url = new URL(base);
  url.username = 'flyway';
  url.password = password;
  const client = new pg.Client({ connectionString: url.toString() });
  try {
    await client.connect();
    await client.query('BEGIN');
    const ids = `SELECT id FROM lead_submission WHERE site = 'test'`;
    await client.query(`DELETE FROM lead_delivery_attempt WHERE submission_id IN (${ids})`);
    await client.query(`DELETE FROM lead_outbox WHERE submission_id IN (${ids})`);
    await client.query(`DELETE FROM lead_submission WHERE site = 'test'`);
    await client.query('COMMIT');
  } catch {
    // Cleanup is best effort: a missing database must not fail the unit tests.
  } finally {
    await client.end().catch(() => undefined);
  }
}

export async function setup(): Promise<void> {
  await cleanup();
}
export async function teardown(): Promise<void> {
  await cleanup();
}
