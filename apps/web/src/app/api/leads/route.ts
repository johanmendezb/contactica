import { randomUUID } from 'node:crypto';
import { buildValidator, LeadSubmissionInput, toStoredIdempotencyKey, isValidIdempotencyKey } from '@contactica/lead-contract';
import type { z } from 'zod';
import { getFormByKey } from '@/lib/content';
import type { FormRow } from '@/lib/content';
import { env } from '@/lib/env';
import { insertSubmission } from '@/lib/leads-db';
import { log } from '@/lib/log';
import { clientKey, rateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 16 * 1024;

const validators = new Map<string, z.ZodTypeAny>();
function validatorFor(form: FormRow): z.ZodTypeAny {
  const cacheKey = `${form.key}:${form.version}:${form.fields.length}:${JSON.stringify(form.fields)}`;
  let v = validators.get(cacheKey);
  if (!v) {
    v = buildValidator(form);
    if (validators.size > 50) validators.clear();
    validators.set(cacheKey, v);
  }
  return v;
}

function reply(body: unknown, status: number, correlationId: string, extra: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { 'X-Correlation-Id': correlationId, 'Cache-Control': 'no-store', ...extra } });
}

export async function POST(request: Request): Promise<Response> {
  const correlationId = request.headers.get('x-correlation-id')?.slice(0, 64) || randomUUID();
  const done = (outcome: string, status: number, extra: Record<string, unknown> = {}) =>
    log(status >= 500 ? 'error' : 'info', 'lead_request', { correlationId, outcome, status, ...extra });

  // 1. Abuse control first: cheapest checks before any parsing or I/O.
  const limit = await rateLimit(clientKey(request.headers));
  if (!limit.allowed) {
    done('rate_limited', 429);
    return reply({ error: 'rate_limited' }, 429, correlationId, { 'Retry-After': String(limit.retryAfterSeconds) });
  }
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > MAX_BODY_BYTES) {
    done('payload_too_large', 413);
    return reply({ error: 'payload_too_large' }, 413, correlationId);
  }

  // 2. Parse. The text is read once and measured, because Content-Length can be absent or wrong.
  let raw: unknown;
  try {
    const text = await request.text();
    if (Buffer.byteLength(text) > MAX_BODY_BYTES) {
      done('payload_too_large', 413);
      return reply({ error: 'payload_too_large' }, 413, correlationId);
    }
    raw = JSON.parse(text);
  } catch {
    done('invalid_json', 400);
    return reply({ error: 'invalid_json' }, 400, correlationId);
  }

  // 3. Honeypot: pretend success so a bot learns nothing; nothing is stored.
  const honeypot = (raw as { honeypot?: unknown } | null)?.honeypot;
  if (typeof honeypot === 'string' && honeypot.length > 0) {
    done('honeypot', 202);
    return reply({ submissionId: randomUUID() }, 202, correlationId);
  }

  const keyHeader = request.headers.get('idempotency-key');
  if (!isValidIdempotencyKey(keyHeader)) {
    done('missing_idempotency_key', 400);
    return reply({ error: 'idempotency_key_required', message: 'Idempotency-Key header: 16 to 128 URL-safe characters' }, 400, correlationId);
  }

  const envelope = LeadSubmissionInput.safeParse(raw);
  if (!envelope.success) {
    done('invalid_envelope', 422);
    return reply({ error: 'validation_failed', issues: envelope.error.issues.map((i) => ({ path: i.path.join('.'), code: i.code })) }, 422, correlationId);
  }
  const input = envelope.data;
  if (input.siteId !== env.siteId()) {
    done('unknown_site', 422);
    return reply({ error: 'unknown_site' }, 422, correlationId);
  }

  // 4. Validate the fields against the CMS form definition (cached, tag form:<key>).
  let form: FormRow | null;
  try {
    form = await getFormByKey(input.formKey);
  } catch {
    done('cms_unavailable', 503, { formKey: input.formKey });
    return reply({ error: 'temporarily_unavailable' }, 503, correlationId, { 'Retry-After': '5' });
  }
  if (!form) {
    done('unknown_form', 422, { formKey: input.formKey });
    return reply({ error: 'unknown_form' }, 422, correlationId);
  }
  if (input.consent.textVersion !== form.consent_text.version) {
    done('consent_version_mismatch', 409, { formKey: form.key });
    return reply({ error: 'consent_version_mismatch', expected: form.consent_text.version }, 409, correlationId);
  }
  const fields = validatorFor(form).safeParse(input.fields);
  if (!fields.success) {
    done('invalid_fields', 422, { formKey: form.key });
    return reply({ error: 'validation_failed', issues: fields.error.issues.map((i) => ({ path: i.path.join('.'), code: i.code })) }, 422, correlationId);
  }

  // 5. Minimized payload: drop optional fields left empty.
  const payload = Object.fromEntries(Object.entries(fields.data as Record<string, unknown>).filter(([, v]) => v !== '' && v !== undefined));
  const synthetic = request.headers.get('x-synthetic-test');

  // 6. Durable write, then (and only then) the 202.
  try {
    const result = await insertSubmission({
      id: randomUUID(),
      site: input.siteId,
      formKey: form.key,
      formVersion: form.version,
      payload,
      consentTextVersion: form.consent_text.version,
      idempotencyKey: toStoredIdempotencyKey(input.siteId, form.key, keyHeader),
      sourceUrl: input.sourceUrl,
      utm: input.utm,
      isTest: Boolean(synthetic),
    });
    done(result.replay ? 'replayed' : 'accepted', 202, { submissionId: result.id, formKey: form.key, synthetic: Boolean(synthetic) });
    return reply({ submissionId: result.id }, 202, correlationId);
  } catch (err) {
    done('store_failed', 503, { formKey: form.key, error: (err as Error).name });
    return reply({ error: 'temporarily_unavailable' }, 503, correlationId, { 'Retry-After': '5' });
  }
}
