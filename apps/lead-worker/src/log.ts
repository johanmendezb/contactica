export type LogFields = Record<string, string | number | boolean | null | undefined>;

/**
 * Structured JSON log line. Callers pass ids, counts and error classes only: never payload or PII.
 * `submissionId` is the correlation id across web, worker and CRM.
 */
export function log(level: 'info' | 'warn' | 'error', msg: string, fields: LogFields = {}): void {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, service: 'lead-worker', msg, ...fields });
  (level === 'error' ? process.stderr : process.stdout).write(line + '\n');
}
