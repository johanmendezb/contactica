import { defineConfig } from 'vitest/config';

// Integration tests share one database: run files sequentially.
export default defineConfig({
  test: { globalSetup: ['test/global-setup.ts'], include: ['test/**/*.test.ts'], fileParallelism: false, testTimeout: 20000 },
});
