import { test, expect } from '@playwright/test';
import { CRITICAL_ROUTES } from './config';

for (const route of CRITICAL_ROUTES) {
  test(`critical route ${route.path} returns 200 with expected title`, async ({ page }) => {
    const res = await page.goto(route.path);
    expect(res?.status(), `status of ${route.path}`).toBe(200);
    await expect(page).toHaveTitle(route.titleIncludes);
  });
}

test('static assets are served with cache headers', async ({ request, page }) => {
  await page.goto('/');
  const asset = await page.evaluate(() => document.querySelector<HTMLScriptElement>('script[src*="/_next/static/"]')?.src ?? '');
  test.skip(!asset, 'no /_next/static asset found on the home page');
  const res = await request.get(asset);
  expect(res.status()).toBe(200);
  expect(res.headers()['cache-control'] ?? '').toMatch(/max-age=\d+/);
});
