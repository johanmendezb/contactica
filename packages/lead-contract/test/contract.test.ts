import { describe, expect, it } from 'vitest';
import {
  FormDefinition,
  LEAD_STATES,
  LeadState,
  LeadSubmissionInput,
  buildValidator,
  isValidIdempotencyKey,
  newIdempotencyKey,
  toStoredIdempotencyKey,
} from '../src/index.js';

const form = {
  key: 'contact',
  version: 1,
  consent_text: { version: 1 },
  fields: [
    { name: 'full_name', label: 'Nombre', type: 'text', required: true },
    { name: 'email', label: 'Correo', type: 'email', required: true },
    { name: 'phone', label: 'Telefono', type: 'phone', required: false },
    {
      name: 'product_interest',
      label: 'Producto',
      type: 'select',
      required: true,
      options: ['seguro-auto', { value: 'seguro-vida', label: 'Vida' }],
    },
  ],
};

const envelope = {
  siteId: 'main',
  formKey: 'contact',
  formVersion: 1,
  fields: { full_name: 'Ana Perez', email: 'ana@example.com', product_interest: 'seguro-auto' },
  consent: { textVersion: 1, accepted: true },
  honeypot: '',
};

describe('LeadSubmissionInput', () => {
  it('accepts a valid envelope', () => {
    expect(LeadSubmissionInput.safeParse(envelope).success).toBe(true);
  });
  it('rejects missing consent', () => {
    const { consent: _c, ...rest } = envelope;
    expect(LeadSubmissionInput.safeParse(rest).success).toBe(false);
  });
  it('rejects consent not accepted', () => {
    const r = LeadSubmissionInput.safeParse({ ...envelope, consent: { textVersion: 1, accepted: false } });
    expect(r.success).toBe(false);
  });
  it('rejects a filled honeypot', () => {
    expect(LeadSubmissionInput.safeParse({ ...envelope, honeypot: 'http://spam' }).success).toBe(false);
  });
  it('defaults a missing honeypot to empty', () => {
    const { honeypot: _h, ...rest } = envelope;
    const r = LeadSubmissionInput.parse(rest);
    expect(r.honeypot).toBe('');
  });
});

describe('FormDefinition', () => {
  it('rejects unknown field types', () => {
    const bad = { ...form, fields: [{ name: 'x', label: 'X', type: 'script', required: false }] };
    expect(FormDefinition.safeParse(bad).success).toBe(false);
    expect(() => buildValidator(bad)).toThrow();
  });
  it('rejects non machine field names', () => {
    const bad = { ...form, fields: [{ name: 'Full Name', label: 'X', type: 'text', required: true }] };
    expect(FormDefinition.safeParse(bad).success).toBe(false);
  });
  it('throws on duplicate field names', () => {
    const dup = { ...form, fields: [form.fields[0], form.fields[0]] };
    expect(() => buildValidator(dup)).toThrow(/duplicate/);
  });
  it('throws on select without options', () => {
    const bad = { ...form, fields: [{ name: 's', label: 'S', type: 'select', required: true }] };
    expect(() => buildValidator(bad)).toThrow(/no options/);
  });
});

describe('buildValidator', () => {
  const v = buildValidator(form);
  it('accepts valid fields', () => {
    expect(v.safeParse(envelope.fields).success).toBe(true);
  });
  it('rejects missing required field', () => {
    const { email: _e, ...rest } = envelope.fields;
    expect(v.safeParse(rest).success).toBe(false);
  });
  it('rejects invalid email', () => {
    expect(v.safeParse({ ...envelope.fields, email: 'nope' }).success).toBe(false);
  });
  it('rejects select value outside options', () => {
    expect(v.safeParse({ ...envelope.fields, product_interest: 'otro' }).success).toBe(false);
  });
  it('accepts object-style select options', () => {
    expect(v.safeParse({ ...envelope.fields, product_interest: 'seguro-vida' }).success).toBe(true);
  });
  it('rejects unknown extra keys (minimized payload)', () => {
    expect(v.safeParse({ ...envelope.fields, extra: 'x' }).success).toBe(false);
  });
  it('accepts optional phone empty and rejects bad phone', () => {
    expect(v.safeParse({ ...envelope.fields, phone: '' }).success).toBe(true);
    expect(v.safeParse({ ...envelope.fields, phone: 'abc' }).success).toBe(false);
    expect(v.safeParse({ ...envelope.fields, phone: '+57 300 123 4567' }).success).toBe(true);
  });
  it('enforces min and max on text', () => {
    const f = { key: 'k', version: 1, fields: [{ name: 't', label: 'T', type: 'text', required: true, validation: { min: 3, max: 5 } }] };
    const t = buildValidator(f);
    expect(t.safeParse({ t: 'ab' }).success).toBe(false);
    expect(t.safeParse({ t: 'abcdef' }).success).toBe(false);
    expect(t.safeParse({ t: 'abcd' }).success).toBe(true);
  });
  it('requires a checkbox to be true when required', () => {
    const c = buildValidator({ key: 'k', version: 1, fields: [{ name: 'ok', label: 'OK', type: 'checkbox', required: true }] });
    expect(c.safeParse({ ok: false }).success).toBe(false);
    expect(c.safeParse({ ok: true }).success).toBe(true);
  });
});

describe('states and idempotency', () => {
  it('exposes the six lifecycle states', () => {
    expect(LEAD_STATES).toHaveLength(6);
    expect(LeadState.safeParse('dead_letter').success).toBe(true);
    expect(LeadState.safeParse('rejected').success).toBe(false);
  });
  it('validates and builds idempotency keys', () => {
    const k = newIdempotencyKey();
    expect(isValidIdempotencyKey(k)).toBe(true);
    expect(isValidIdempotencyKey('short')).toBe(false);
    expect(toStoredIdempotencyKey('main', 'contact', k)).toBe(`main:contact:${k}`);
    expect(() => toStoredIdempotencyKey('main', 'contact', 'bad key!')).toThrow();
  });
});
