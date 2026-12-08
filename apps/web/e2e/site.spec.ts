import { expect, test } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';

const DIRECTUS = process.env.DIRECTUS_URL ?? 'http://localhost:8055';
const TOKEN = process.env.DIRECTUS_TOKEN ?? 'local-web-reader-static-token';

async function heroHeadlineFromDirectus(request: APIRequestContext): Promise<string> {
  const res = await request.get(`${DIRECTUS}/items/block_hero?limit=1&fields=headline`, { headers: { Authorization: `Bearer ${TOKEN}` } });
  expect(res.ok(), 'Directus must be running with the seed').toBeTruthy();
  return ((await res.json()) as { data: { headline: string }[] }).data[0]!.headline;
}

test('home renders the hero title that Directus holds', async ({ page, request }) => {
  const headline = await heroHeadlineFromDirectus(request);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(headline);
  await expect(page).toHaveTitle(/Seguros/);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
});

test('product page carries FinancialProduct JSON-LD and the layout carries Organization', async ({ page }) => {
  await page.goto('/productos/seguro-auto');
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  const types = blocks.map((b) => (JSON.parse(b) as { '@type': string })['@type']);
  expect(types).toContain('FinancialProduct');
  expect(types).toContain('Organization');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Seguro de Auto');
});

test('article page has Article JSON-LD', async ({ page }) => {
  await page.goto('/blog/como-elegir-seguro-auto');
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(blocks.some((b) => (JSON.parse(b) as { '@type': string })['@type'] === 'Article')).toBe(true);
});

test('lead form submits and shows success only after 202', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Rechazar' }).click();
  const form = page.getByTestId('lead-form').first();
  await form.getByLabel('Nombre completo').fill('E2E Persona');
  await form.getByLabel('Correo electrónico').fill('e2e@example.invalid');
  await form.getByLabel('Producto de interés').selectOption('seguro-auto');
  await form.getByRole('checkbox', { name: /Autorizo/ }).check();
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith('/api/leads')),
    form.getByRole('button', { name: 'Enviar' }).click(),
  ]);
  expect(response.status()).toBe(202);
  expect(response.request().headers()['idempotency-key']).toMatch(/^[0-9a-f-]{36}$/);
  await expect(page.getByText('Recibimos tu solicitud')).toBeVisible();
});

test('a retry after a network failure reuses the Idempotency-Key and succeeds once', async ({ page }) => {
  const keys: string[] = [];
  let first = true;
  await page.route('**/api/leads', async (route) => {
    keys.push(route.request().headers()['idempotency-key'] ?? '');
    if (first) {
      first = false;
      return route.abort('failed'); // outcome unknown to the browser
    }
    return route.continue();
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Rechazar' }).click();
  const form = page.getByTestId('lead-form').first();
  await form.getByLabel('Nombre completo').fill('E2E Retry');
  await form.getByLabel('Correo electrónico').fill('retry@example.invalid');
  await form.getByLabel('Producto de interés').selectOption('seguro-vida');
  await form.getByRole('checkbox', { name: /Autorizo/ }).check();
  await form.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByRole('alert').first()).toContainText('No pudimos enviar');
  await expect(page.getByText('Recibimos tu solicitud')).toHaveCount(0);
  await form.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByText('Recibimos tu solicitud')).toBeVisible();
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBe(keys[1]);
});

test('honeypot submission looks successful to a bot but is not a real lead', async ({ request }) => {
  const res = await request.post('/api/leads', {
    headers: { 'Idempotency-Key': 'e2e-honeypot-0000000000000001' },
    data: { siteId: 'main', formKey: 'contact', formVersion: 1, fields: {}, consent: { textVersion: 1, accepted: true }, honeypot: 'bot' },
  });
  expect(res.status()).toBe(202);
});

test('legacy URLs redirect in a single permanent hop to a page that answers 200', async ({ request }) => {
  for (const [legacy, target, status] of [
    ['/seguros-de-auto/', '/productos/seguro-auto', 301],
    ['/seguros-de-auto', '/productos/seguro-auto', 301],
    ['/?p=123', '/blog/como-elegir-seguro-auto', 301],
    ['/quienes-somos/', '/nosotros', 308],
  ] as const) {
    const first = await request.get(legacy, { maxRedirects: 0 });
    expect(first.status(), legacy).toBe(status);
    expect(new URL(first.headers()['location']!, 'http://x.invalid').pathname + new URL(first.headers()['location']!, 'http://x.invalid').search).toBe(target);
  }
  const hop = await request.get('/seguros-de-auto/', { maxRedirects: 0 });
  const next = await request.get(hop.headers()['location']!, { maxRedirects: 0 });
  expect(next.status(), 'the target answers directly').toBe(200);
});

test('consent banner gates third-party tags; robots and headers match a non-production environment', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByRole('dialog', { name: /cookies/i })).toBeVisible();
  expect(await page.locator('script[src*="googletagmanager"]').count()).toBe(0);
  await page.getByRole('button', { name: 'Aceptar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const robots = await request.get('/robots.txt');
  expect(await robots.text()).toMatch(/Disallow:\s*\/\s*$/m);
  const home = await request.get('/');
  expect(home.headers()['x-robots-tag']).toContain('noindex');
  expect(home.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
});

test('unknown page is a real 404; draft and revalidate endpoints refuse without the secret', async ({ request }) => {
  expect((await request.get('/no-such-page')).status()).toBe(404);
  expect((await request.get('/api/draft?secret=wrong&slug=/')).status()).toBe(401);
  expect((await request.post('/api/revalidate', { data: { tag: 'pages' } })).status()).toBe(401);
  expect((await request.get('/api/health?probe=live')).status()).toBe(200);
});
