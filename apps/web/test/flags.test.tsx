import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resolve } from 'node:path';
import { initFlags, loadRegistry } from '@contactica/feature-flags';

const enabled = new Map<string, boolean>();
const revalidateTag = vi.fn();
vi.mock('next/cache', () => ({ revalidateTag, unstable_cache: (fn: () => unknown) => fn }));
vi.mock('@/lib/flags', () => ({
  flagEnabled: async (key: string) => enabled.get(key) ?? false,
  ensureFlags: async () => undefined,
}));
vi.mock('@/lib/content', () => ({}));

const { ThirdPartyTags } = await import('@/components/ThirdPartyTags');
const { FormSection } = await import('@/components/blocks/async');
const { LeadForm } = await import('@/components/LeadForm');
const { POST } = await import('@/app/api/flags/changed/route');

beforeEach(() => {
  enabled.clear();
  revalidateTag.mockClear();
  process.env.REVALIDATE_SECRET = 'unit-test-secret';
});

describe('third-party-tags flag', () => {
  it('ON passes the GTM id to the consent component', async () => {
    enabled.set('third-party-tags', true);
    const el = await ThirdPartyTags({ gtmId: 'GTM-ABC123' });
    expect(el.props.gtmId).toBe('GTM-ABC123');
  });
  it('OFF removes the GTM id so nothing loads even with consent', async () => {
    enabled.set('third-party-tags', false);
    const el = await ThirdPartyTags({ gtmId: 'GTM-ABC123' });
    expect(el.props.gtmId).toBe('');
  });
});

const form = {
  key: 'contact',
  version: 1,
  consent_text: { version: 1, body: '<p>ok</p>' },
  fields: [
    { name: 'full_name', label: 'Nombre', type: 'text', required: true, options: [] },
    { name: 'email', label: 'Correo', type: 'email', required: true, options: [] },
    { name: 'phone', label: 'Telefono', type: 'phone', required: false, options: [] },
    { name: 'product_interest', label: 'Producto', type: 'text', required: true, options: [] },
  ],
} as never;

describe('lead-form-v2 flag', () => {
  it('OFF renders form v1 (single step, no fieldsets)', async () => {
    enabled.set('lead-form-v2', false);
    const el = await FormSection({ form, heading: null, successMessage: null });
    const html = renderToStaticMarkup(el);
    expect(html).toContain('data-variant="v1"');
    expect(html).not.toContain('<fieldset');
    expect(html).toContain('Enviar');
  });
  it('ON renders form v2 (two steps, same fields)', async () => {
    enabled.set('lead-form-v2', true);
    const el = await FormSection({ form, heading: null, successMessage: null });
    const html = renderToStaticMarkup(el);
    expect(html).toContain('data-variant="v2"');
    expect(html).toContain('Paso 1 de 2');
    expect(html).toContain('Paso 2 de 2');
    for (const name of ['full_name', 'email', 'phone', 'product_interest']) expect(html).toContain(`name="${name}"`);
  });
  it('both variants keep the honeypot and the consent checkbox', () => {
    for (const variant of ['v1', 'v2'] as const) {
      const html = renderToStaticMarkup(
        <LeadForm siteId="main" formKey="contact" formVersion={1} fields={[]} consent={{ version: 1, html: 'x' }} successMessage={null} variant={variant} />,
      );
      expect(html).toContain('name="website"');
      expect(html).toContain('name="consent"');
    }
  });
});

describe('POST /api/flags/changed', () => {
  const call = (secret: string | null, body: unknown) =>
    POST(
      new Request('http://localhost/api/flags/changed', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(secret === null ? {} : { 'x-revalidate-secret': secret }) },
        body: JSON.stringify(body),
      }),
    );

  beforeEach(async () => initFlags({ registry: loadRegistry(resolve(import.meta.dirname, '../../../flags/flags.yaml')) }));

  it('rejects a wrong secret', async () => {
    expect((await call('nope', { key: 'lead-form-v2' })).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
  it('404 for a flag that is not in the registry', async () => {
    expect((await call('unit-test-secret', { key: 'ghost' })).status).toBe(404);
  });
  it('revalidates the cache tags of a flag with affects_cache', async () => {
    const res = await call('unit-test-secret', { key: 'lead-form-v2' });
    expect(res.status).toBe(200);
    expect(revalidateTag).toHaveBeenCalledWith('flags', 'max');
    expect(revalidateTag).toHaveBeenCalledWith('flag:lead-form-v2', 'max');
  });
  it('revalidates nothing for a flag without affects_cache', async () => {
    const res = await call('unit-test-secret', { key: 'lead-crm-delivery' });
    expect(await res.json()).toEqual({ flag: 'lead-crm-delivery', revalidated: [] });
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
