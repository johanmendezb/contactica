import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

// Proves the edge (WAF, routing) lets a lead POST through. The X-Synthetic-Test header lets the
// web app and the worker tag the row (is_test = true) so the CRM can ignore or sandbox it.
test('test lead submission through the edge returns 202', async ({ request }) => {
  const key = randomUUID();
  const payload = process.env.LEAD_PAYLOAD_JSON
    ? JSON.parse(process.env.LEAD_PAYLOAD_JSON)
    : {
        // Envelope of POST /api/leads (packages/lead-contract LeadSubmissionInput).
        siteId: process.env.SITE_ID ?? 'main',
        formKey: 'contact',
        formVersion: 1,
        fields: {
          full_name: 'Edge Contract Test',
          email: 'edge-contract@example.invalid',
          phone: '+10000000000',
          product_interest: 'seguro-auto',
        },
        consent: { textVersion: 1, accepted: true },
        honeypot: '', // stays empty
      };
  const res = await request.post('/api/leads', {
    data: payload,
    headers: { 'Idempotency-Key': key, 'X-Synthetic-Test': 'edge-contract', 'Content-Type': 'application/json' },
  });
  expect(res.status(), await res.text()).toBe(202);
  const body = await res.json();
  expect(body.submissionId).toBeTruthy();
});
