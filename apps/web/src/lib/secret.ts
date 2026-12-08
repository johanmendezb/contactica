import { createHash, timingSafeEqual } from 'node:crypto';

/** Constant-time string comparison; hashing first makes both buffers the same length. */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb) && a.length > 0 && b.length > 0;
}
