import { z } from 'zod';
import type { FormFieldDefinition } from './form-definition.js';
import { FormDefinition } from './form-definition.js';

const PHONE = /^\+?[0-9 ()-]{7,20}$/;

function optionValues(field: FormFieldDefinition): string[] {
  return (field.options ?? []).map((o) => (typeof o === 'string' ? o : o.value));
}

function fieldSchema(field: FormFieldDefinition): z.ZodTypeAny {
  const min = field.validation?.min;
  const max = field.validation?.max;
  let base: z.ZodTypeAny;

  switch (field.type) {
    case 'text':
    case 'textarea': {
      let s = z.string().trim();
      s = s.min(field.required ? Math.max(min ?? 1, 1) : (min ?? 0));
      s = s.max(max ?? (field.type === 'text' ? 200 : 2000));
      base = s;
      break;
    }
    case 'email':
      base = z.string().trim().email().max(254);
      break;
    case 'phone':
      base = z.string().trim().regex(PHONE, 'invalid phone number');
      break;
    case 'select': {
      const values = optionValues(field);
      if (values.length === 0) throw new Error(`select field "${field.name}" has no options`);
      base = z.enum(values as [string, ...string[]]);
      break;
    }
    case 'checkbox':
      base = field.required ? z.literal(true) : z.boolean();
      break;
    default: {
      const unreachable: never = field.type;
      throw new Error(`unsupported field type: ${String(unreachable)}`);
    }
  }

  if (field.required) return base;
  // Optional: absent or empty string is accepted and dropped.
  return z.union([base, z.literal('')]).optional();
}

/**
 * Turns a Directus form definition into a strict zod object for LeadSubmissionInput.fields.
 * Unknown keys are rejected (minimized payload), unknown field types throw at build time.
 */
export function buildValidator(definition: unknown): z.ZodObject<Record<string, z.ZodTypeAny>, 'strict'> {
  const parsed = FormDefinition.parse(definition);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of parsed.fields) {
    if (field.name in shape) throw new Error(`duplicate field name: ${field.name}`);
    shape[field.name] = fieldSchema(field);
  }
  return z.object(shape).strict();
}
