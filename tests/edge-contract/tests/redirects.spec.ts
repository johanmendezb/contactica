import { test, expect } from '@playwright/test';
import { loadRedirects } from './config';

const rows = loadRedirects();

test('redirect map is available', () => {
  expect(rows.length, 'no redirect-map.csv found (set REDIRECT_MAP)').toBeGreaterThan(0);
});

for (const row of rows) {
  test(`legacy ${row.legacy} is a single ${row.status} hop to ${row.target}`, async ({ request }) => {
    const first = await request.get(row.legacy, { maxRedirects: 0 });
    expect(first.status()).toBe(row.status);
    const loc = first.headers()['location'] ?? '';
    const url = new URL(loc, 'http://placeholder.invalid');
    expect(url.pathname + url.search).toBe(row.target);
    const second = await request.get(new URL(loc, first.url()).toString(), { maxRedirects: 0 });
    expect(second.status(), 'target must answer directly, no second hop').toBe(200);
  });
}
