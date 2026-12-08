/**
 * Exponential backoff with full jitter (AWS Architecture Blog, "Exponential Backoff And Jitter").
 * ceiling = min(cap, base * 2^(attempt - 1)); delay = uniform(0, ceiling).
 * `attempt` is the number of attempts made so far (1 after the first failure).
 */
export function backoffCeilingMs(attempt: number, baseMs: number, capMs: number): number {
  const exp = Math.min(Math.max(attempt, 1) - 1, 30); // avoid overflow for absurd attempt counts
  return Math.min(capMs, baseMs * 2 ** exp);
}

export function backoffDelayMs(
  attempt: number,
  baseMs: number,
  capMs: number,
  random: () => number = Math.random,
): number {
  return Math.floor(random() * backoffCeilingMs(attempt, baseMs, capMs));
}
