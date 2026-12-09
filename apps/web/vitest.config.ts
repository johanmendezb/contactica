import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Local runs read the repo .env (LEADS_DATABASE_URL, secrets). CI provides the variables directly.
const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
const fromFile: Record<string, string> = {};
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line);
    if (m?.[1]) fromFile[m[1]] = m[2] ?? '';
  }
}

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@contactica/feature-flags': fileURLToPath(new URL('../../packages/feature-flags/src/index.ts', import.meta.url)),
      '@contactica/lead-contract': fileURLToPath(new URL('../../packages/lead-contract/src/index.ts', import.meta.url)),
    },
  },
  test: {
    include: ['test/**/*.test.{ts,tsx}'],
    onConsoleLog: () => false, // structured request logs are noise in test output
    env: { ...fromFile, REDIS_URL: '', SITE_ID: 'main', NODE_ENV: 'test' },
  },
});
