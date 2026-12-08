import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';

export const FAILURE_MODES = ['none', 'down', 'slow', 'flaky'] as const;
export type FailureMode = (typeof FAILURE_MODES)[number];

export interface StoredLead {
  externalId: string;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface MockCrmOptions {
  apiKey: string;
  mode?: FailureMode;
  /** Delay applied in "slow" mode. Longer than the worker timeout on purpose. */
  slowMs?: number;
  /** Injectable for tests: returns a number in [0, 1). */
  random?: () => number;
}

export interface MockCrm {
  server: Server;
  store: Map<string, StoredLead>;
  getMode(): FailureMode;
  setMode(mode: FailureMode): void;
}

const MAX_BODY_BYTES = 64 * 1024;

export function isFailureMode(value: unknown): value is FailureMode {
  return typeof value === 'string' && (FAILURE_MODES as readonly string[]).includes(value);
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text) });
  res.end(text);
}

function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('body_too_large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null'));
      } catch {
        reject(new Error('invalid_json'));
      }
    });
    req.on('error', reject);
  });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function renderPage(store: Map<string, StoredLead>, mode: FailureMode): string {
  const rows = [...store.values()]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((lead) => {
      const d = lead.data;
      const payload = (d.payload ?? {}) as Record<string, unknown>;
      const cell = (v: unknown) => escapeHtml(typeof v === 'string' ? v : '');
      return `<tr><td><code>${escapeHtml(lead.externalId)}</code></td><td>${cell(payload.full_name)}</td><td>${cell(
        payload.email,
      )}</td><td>${cell(payload.product_interest)}</td><td>v${lead.version}</td><td>${escapeHtml(lead.updatedAt)}</td></tr>`;
    })
    .join('');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta http-equiv="refresh" content="2">
<title>Mock CRM</title>
<style>body{font:15px system-ui;margin:2rem;color:#1a1a1a}table{border-collapse:collapse;width:100%}
th,td{border-bottom:1px solid #ddd;padding:.4rem .6rem;text-align:left}.mode{padding:.1rem .5rem;border-radius:4px;background:${
    mode === 'none' ? '#d6f5dd' : '#ffd9d6'
  }}</style></head><body>
<h1>Mock CRM</h1>
<p>Failure mode: <span class="mode">${mode}</span> | Leads received: <strong>${store.size}</strong> (page refreshes every 2 s)</p>
<table><thead><tr><th>External id</th><th>Name</th><th>Email</th><th>Product</th><th>Version</th><th>Updated</th></tr></thead>
<tbody>${rows || '<tr><td colspan="6">No leads yet</td></tr>'}</tbody></table>
</body></html>`;
}

export function createMockCrm(options: MockCrmOptions): MockCrm {
  let mode: FailureMode = options.mode ?? 'none';
  const slowMs = options.slowMs ?? 8000;
  const random = options.random ?? Math.random;
  const store = new Map<string, StoredLead>();

  const authorized = (req: IncomingMessage): boolean =>
    req.headers.authorization === `Bearer ${options.apiKey}`;

  const server = createServer((req, res) => {
    void handle(req, res).catch(() => {
      if (!res.headersSent) sendJson(res, 500, { error: 'internal' });
      else res.end();
    });
  });

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const path = url.pathname;
    const method = req.method ?? 'GET';

    if (method === 'GET' && path === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(renderPage(store, mode));
      return;
    }
    if (method === 'GET' && path === '/healthz') {
      sendJson(res, 200, { ok: true });
      return;
    }

    if (!authorized(req)) {
      sendJson(res, 401, { error: 'unauthorized' });
      return;
    }

    if (path === '/__admin/mode') {
      if (method === 'GET') {
        sendJson(res, 200, { mode });
        return;
      }
      if (method === 'POST') {
        const body = (await readJson(req).catch(() => null)) as { mode?: unknown } | null;
        if (!body || !isFailureMode(body.mode)) {
          sendJson(res, 400, { error: 'invalid_mode', allowed: FAILURE_MODES });
          return;
        }
        mode = body.mode;
        sendJson(res, 200, { mode });
        return;
      }
    }

    if (method === 'GET' && path === '/leads') {
      sendJson(res, 200, { count: store.size, leads: [...store.values()] });
      return;
    }

    const match = /^\/leads\/([^/]+)$/.exec(path);
    if (method === 'PUT' && match) {
      const externalId = decodeURIComponent(match[1] as string);
      if (mode === 'down') {
        sendJson(res, 503, { error: 'service_unavailable' });
        return;
      }
      if (mode === 'flaky' && random() < 0.5) {
        sendJson(res, 500, { error: 'flaky_failure' });
        return;
      }
      const body = await readJson(req).catch((e: Error) => e);
      if (body instanceof Error || body === null || typeof body !== 'object' || Array.isArray(body)) {
        sendJson(res, 400, { error: 'invalid_body' });
        return;
      }
      if (mode === 'slow') await new Promise((r) => setTimeout(r, slowMs));
      // Upsert happens even if the caller already gave up: the "timeout, outcome unknown" case.
      const now = new Date().toISOString();
      const existing = store.get(externalId);
      const lead: StoredLead = existing
        ? { ...existing, data: body as Record<string, unknown>, updatedAt: now, version: existing.version + 1 }
        : { externalId, data: body as Record<string, unknown>, createdAt: now, updatedAt: now, version: 1 };
      store.set(externalId, lead);
      if (!res.writableEnded && !res.destroyed) {
        sendJson(res, existing ? 200 : 201, { externalId, version: lead.version });
      }
      return;
    }

    sendJson(res, 404, { error: 'not_found' });
  }

  return {
    server,
    store,
    getMode: () => mode,
    setMode: (m) => {
      mode = m;
    },
  };
}
