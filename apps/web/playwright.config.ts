import { defineConfig } from '@playwright/test';

// Runs against the production build (`next build` then `next start`) on port 3000.
// `pnpm e2e` builds first; `pnpm e2e:run` reuses an existing build.
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  retries: 0,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:3000' },
  webServer: {
    command: 'pnpm start:local',
    url: 'http://localhost:3000/api/health?probe=live',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
