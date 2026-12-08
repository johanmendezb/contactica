const KEY = /^[A-Za-z0-9_-]{16,128}$/;

/** Idempotency-Key header values: URL-safe, 16 to 128 characters (a UUID fits). */
export function isValidIdempotencyKey(value: unknown): value is string {
  return typeof value === 'string' && KEY.test(value);
}

/** Generates a key on the client; crypto.randomUUID is available in browsers and Node 20. */
export function newIdempotencyKey(): string {
  return globalThis.crypto.randomUUID();
}

/**
 * Normalizes the header to the stored key. The form key is prefixed so the same client key
 * used on two forms never collides, and the stored value never holds PII.
 */
export function toStoredIdempotencyKey(siteId: string, formKey: string, headerValue: string): string {
  if (!isValidIdempotencyKey(headerValue)) throw new Error('invalid Idempotency-Key');
  return `${siteId}:${formKey}:${headerValue}`;
}
