import { test, expect } from '@playwright/test';
import { EXPECT_ENV } from './config';

test('security headers are present on the home page', async ({ request }) => {
  const res = await request.get('/');
  const h = res.headers();
  expect(h['strict-transport-security'] ?? '', 'HSTS').toMatch(/max-age=\d{6,}/);
  expect(h['x-content-type-options'], 'nosniff').toBe('nosniff');
  expect(h['referrer-policy'], 'Referrer-Policy').toBeTruthy();
  expect(h['content-security-policy'] ?? h['content-security-policy-report-only'], 'CSP (enforced or report-only)').toBeTruthy();
  expect(h['x-frame-options'] ?? h['content-security-policy'] ?? '', 'clickjacking protection').toBeTruthy();
});

test(`robots behavior matches environment (${EXPECT_ENV})`, async ({ request }) => {
  const home = await request.get('/');
  const robotsTag = home.headers()['x-robots-tag'] ?? '';
  const robots = await request.get('/robots.txt');
  expect(robots.status()).toBe(200);
  const body = await robots.text();
  if (EXPECT_ENV === 'production') {
    expect(robotsTag, 'no X-Robots-Tag noindex on production').not.toMatch(/noindex/i);
    expect(body, 'production must not disallow everything').not.toMatch(/Disallow:\s*\/\s*$/m);
    expect(body).toMatch(/Sitemap:/i);
  } else {
    const html = await home.text();
    const noindex = /noindex/i.test(robotsTag) || /<meta[^>]+name=["']robots["'][^>]+noindex/i.test(html) || /Disallow:\s*\/\s*$/m.test(body);
    expect(noindex, 'non-production must be noindex').toBe(true);
  }
});

test('sitemap is reachable', async ({ request }) => {
  const res = await request.get('/sitemap.xml');
  expect(res.status()).toBe(200);
  expect(await res.text()).toContain('<urlset');
});

test('WAF canary: a harmless request is allowed', async ({ request }) => {
  const res = await request.get('/?q=seguro+de+auto');
  expect(res.status()).toBeLessThan(400);
});
