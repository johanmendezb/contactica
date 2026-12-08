import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { Pool } from 'pg';

/** /healthz: process is alive. /readyz: the leads database answers. */
export function createHealthServer(pool: Pool): Server {
  return createServer((req, res) => {
    const send = (status: number, body: object) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (req.url === '/healthz') return send(200, { status: 'ok' });
    if (req.url === '/readyz') {
      pool
        .query('SELECT 1')
        .then(() => send(200, { status: 'ready' }))
        .catch(() => send(503, { status: 'database_unreachable' }));
      return;
    }
    send(404, { error: 'not_found' });
  });
}
