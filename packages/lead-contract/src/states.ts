import { z } from 'zod';

/** Lead lifecycle states (docs/20-domain/lead-lifecycle.md). `received` is request-path only. */
export const LEAD_STATES = [
  'received',
  'accepted',
  'pending_delivery',
  'delivered',
  'failed_retrying',
  'dead_letter',
] as const;

export const LeadState = z.enum(LEAD_STATES);
export type LeadState = z.infer<typeof LeadState>;

/** States stored in lead_submission.status (matches the CHECK constraint in V1). */
export const PERSISTED_LEAD_STATES = [
  'accepted',
  'pending_delivery',
  'delivered',
  'failed_retrying',
  'dead_letter',
] as const satisfies readonly LeadState[];
