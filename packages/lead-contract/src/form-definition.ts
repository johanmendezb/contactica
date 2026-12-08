import { z } from 'zod';

/** Field type allowlist (business rule BR-06). Anything else is rejected, never rendered. */
export const FIELD_TYPES = ['text', 'email', 'phone', 'select', 'textarea', 'checkbox'] as const;
export const FieldType = z.enum(FIELD_TYPES);
export type FieldType = z.infer<typeof FieldType>;

const FieldValidation = z
  .object({
    min: z.number().int().nonnegative().optional(),
    max: z.number().int().positive().optional(),
  })
  .strict();

const FieldOption = z.union([
  z.string().min(1),
  z.object({ value: z.string().min(1), label: z.string().optional() }),
]);

/** One row of Directus `form_fields`. Declarative only: no code, no free regex. */
export const FormFieldDefinition = z.object({
  name: z.string().regex(/^[a-z][a-z0-9_]*$/, 'machine name: lowercase letters, digits, underscore'),
  label: z.string().min(1),
  type: FieldType,
  required: z.boolean().default(false),
  validation: FieldValidation.nullish(),
  options: z.array(FieldOption).nullish(),
  crm_field: z.string().nullish(),
  sort: z.number().int().optional(),
});
export type FormFieldDefinition = z.infer<typeof FormFieldDefinition>;

/** A Directus `forms` item with its `fields` and `consent_text` expanded. */
export const FormDefinition = z.object({
  key: z.string().min(1),
  version: z.number().int().positive().default(1),
  fields: z.array(FormFieldDefinition).min(1),
  consent_text: z.object({ version: z.number().int().positive() }).passthrough().optional(),
});
export type FormDefinition = z.infer<typeof FormDefinition>;
