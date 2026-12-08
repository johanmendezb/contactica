import { defineConfig } from '@playwright/test';

const baseURL = process.env.BASE_URL;
if (!baseURL) throw new Error('BASE_URL is required, for example BASE_URL=https://staging.example.com');

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  retries: 1, // one retry absorbs edge propagation noise; a second failure is a real failure
  workers: 2,
  reporter: [['list'], ['json', { outputFile: 'results/edge-contract.json' }], ['html', { open: 'never', outputFolder: 'results/html' }]],
  use: { baseURL, extraHTTPHeaders: { 'User-Agent': 'contactica-edge-contract/1.0' } },
});
