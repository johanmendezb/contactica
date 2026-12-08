import { z } from 'zod';

export const Consent = z.object({
  textVersion: z.number().int().positive(),
  accepted: z.literal(true, { errorMap: () => ({ message: 'consent must be accepted' }) }),
});
export type Consent = z.infer<typeof Consent>;

/**
 * Envelope of POST /api/leads. `fields` is only checked as a flat record here; the per-form
 * rules come from buildValidator(formDefinition), which runs on the server against the CMS form.
 */
export const LeadSubmissionInput = z.object({
  siteId: z.string().min(1).max(64),
  formKey: z.string().min(1).max(64),
  formVersion: z.number().int().positive(),
  fields: z.record(z.union([z.string(), z.boolean(), z.number()])),
  consent: Consent,
  /** Honeypot: real users never see this input, so it must be empty or absent. */
  honeypot: z.string().max(0, 'bot detected').optional().default(''),
  sourceUrl: z.string().url().max(2048).optional(),
  utm: z.record(z.string().max(256)).optional(),
});
export type LeadSubmissionInput = z.infer<typeof LeadSubmissionInput>;

export const LeadAccepted = z.object({ submissionId: z.string().uuid() });
export type LeadAccepted = z.infer<typeof LeadAccepted>;
