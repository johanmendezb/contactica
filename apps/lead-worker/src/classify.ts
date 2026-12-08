export type AttemptOutcome = 'success' | 'timeout' | 'crm_error' | 'rejected';

export interface DeliveryFailure {
  outcome: Exclude<AttemptOutcome, 'success'>;
  /** Error class and code only, never PII. Stored in lead_outbox.last_error. */
  errorClass: string;
  httpStatus: number | null;
  retryable: boolean;
}

export class CrmHttpError extends Error {
  constructor(public readonly status: number) {
    super(`crm_http_${status}`);
  }
}

export class CrmTimeoutError extends Error {
  constructor() {
    super('crm_timeout');
  }
}

/**
 * Policy: timeouts, network errors, 5xx and 429 are retryable; any other 4xx is a permanent rejection
 * and goes straight to dead_letter (retrying cannot fix a payload the CRM refuses).
 */
export function classifyError(err: unknown): DeliveryFailure {
  if (err instanceof CrmTimeoutError) {
    return { outcome: 'timeout', errorClass: 'timeout', httpStatus: null, retryable: true };
  }
  if (err instanceof CrmHttpError) {
    const s = err.status;
    if (s === 429) return { outcome: 'crm_error', errorClass: 'http_429', httpStatus: s, retryable: true };
    if (s >= 500) return { outcome: 'crm_error', errorClass: `http_${s}`, httpStatus: s, retryable: true };
    if (s >= 400) return { outcome: 'rejected', errorClass: `http_${s}`, httpStatus: s, retryable: false };
    // Unexpected 3xx or 1xx from an upsert endpoint: treat as a CRM fault, retry.
    return { outcome: 'crm_error', errorClass: `http_${s}`, httpStatus: s, retryable: true };
  }
  return { outcome: 'crm_error', errorClass: 'network', httpStatus: null, retryable: true };
}
