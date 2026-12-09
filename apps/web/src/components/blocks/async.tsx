import Link from 'next/link';
import { getFormById, getProductById } from '@/lib/content';
import { flagEnabled } from '@/lib/flags';
import { log } from '@/lib/log';
import { toPlainText } from '@/lib/sanitize';
import type { FormBlockItem, ProductHighlightItem } from '@/lib/types';
import { LeadForm } from '../LeadForm';
import { sanitizeRichText } from '@/lib/sanitize';
import { env } from '@/lib/env';

export async function ProductHighlight({ item }: { item: ProductHighlightItem }) {
  if (!item.product) return null;
  const p = await getProductById(item.product);
  if (!p) return null;
  return (
    <section className={item.variant === 'banner' ? 'highlight banner' : 'highlight card'}>
      <h2>{p.name}</h2>
      <p>{toPlainText(p.summary)}</p>
      <Link className="btn" href={`/productos/${p.slug}`}>Ver {p.name}</Link>
    </section>
  );
}

export async function FormBlock({ item }: { item: FormBlockItem }) {
  if (!item.form) return null;
  const form = await getFormById(item.form);
  if (!form) {
    log('warn', 'form_block_without_form', { formId: item.form });
    return null;
  }
  return <FormSection form={form} heading={item.heading ?? form.name ?? null} successMessage={item.success_message ?? form.success_message ?? null} />;
}

/** Flag `lead-form-v2` picks the form variant on the server; OFF renders v1. */
export async function FormSection({
  form,
  heading,
  successMessage,
}: {
  form: NonNullable<Awaited<ReturnType<typeof getFormById>>>;
  heading: string | null;
  successMessage: string | null;
}) {
  const variant = (await flagEnabled('lead-form-v2')) ? 'v2' : 'v1';
  return (
    <section id="contacto" className="form-section">
      {heading ? <h2>{heading}</h2> : null}
      <LeadForm
        siteId={env.siteId()}
        formKey={form.key}
        formVersion={form.version}
        successMessage={successMessage}
        variant={variant}
        consent={{ version: form.consent_text.version, html: sanitizeRichText(form.consent_text.body) }}
        fields={form.fields.map((f) => ({
          name: f.name,
          label: f.label,
          type: f.type,
          required: f.required,
          options: (f.options ?? []).map((o) => (typeof o === 'string' ? { value: o, label: o } : { value: o.value, label: o.label ?? o.value })),
        }))}
      />
    </section>
  );
}
