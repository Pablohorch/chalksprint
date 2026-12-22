import { createServer } from 'node:http';
import { readFileSync, mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { Board, atomicWrite } from './board.mjs';
import { check, validId, isObject } from './scene.mjs';
import { authority, origin, port, home, session, keyPath, version } from './config.mjs';

const files = new Map([
  ['/', ['index.html', 'text/html']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/style.css', ['style.css', 'text/css']],
  ['/render.js', ['render.js', 'text/javascript']],
  ['/icons.js', ['icons.js', 'text/javascript']],
  ['/logo.svg', ['logo.svg', 'image/svg+xml']],
]);
const csp =
  "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
const key = randomBytes(32).toString('hex');
mkdirSync(home, { recursive: true, mode: 0o700 });
const board = new Board(session);
function exit() {
  server.close();
  server.closeAllConnections();
  clearInterval(idle);
}
async function body(req, max) {
  check(req.headers['content-type']?.split(';')[0] === 'application/json', 'JSON required');
  const chunks = [];
  let n = 0;
  for await (const chunk of req) {
    n += chunk.length;
    check(n <= max, 'Request too large');
    chunks.push(chunk);
  }
  const data = JSON.parse(Buffer.concat(chunks).toString());
  check(isObject(data), 'Expected JSON object');
  return data;
}
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', csp);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  function reply(value, status = 200) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(value));
  }
  try {
    const h = req.headers;
    if (h.host !== authority || (h.origin && h.origin !== origin))
      return reply({ error: 'Local connections only' }, 403);
    const url = new URL(req.url, origin),
      path = url.pathname;
    if (
      url.origin !== origin ||
      (h['sec-fetch-site'] &&
        !['same-origin', 'none'].includes(h['sec-fetch-site']) &&
        !(req.method === 'GET' && path === '/' && h['sec-fetch-mode'] === 'navigate'))
    )
      return reply({ error: 'Invalid origin' }, 403);
    if (req.method === 'GET') {
      if (path === '/health') return reply({ app: 'chalksprint', version });
      if (files.has(path)) {
        const [file, mime] = files.get(path);
        const asset = readFileSync(new URL('../assets/' + file, import.meta.url));
        res.writeHead(200, { 'Content-Type': mime + '; charset=utf-8' });
        res.end(asset);
        return;
      }
      if (path === '/events') {
        const id = url.searchParams.get('viewer');
        check(validId(id) && board.viewers.size < 48, 'Invalid viewer or too many clients');
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          Connection: 'keep-alive',
        });
        res.write('retry: 750\n\n');
        const unsubscribe = board.subscribe(id, (frame) => {
          if (res.writableLength > 4 * 1024 * 1024) res.destroy();
          else if (!res.destroyed) res.write(frame);
        });
        const heartbeat = setInterval(() => res.write(': keepalive\n\n'), 12000);
        res.on('close', () => {
          clearInterval(heartbeat);
          unsubscribe();
        });
        return;
      }
    }
    if (req.method === 'POST' && h['x-chalksprint'] === '1') {
      if (path === '/ack') {
        board.ack(await body(req, 16384));
        return reply({ ok: true });
      }
      if (path === '/command') {
        const payload = await body(req, 1024);
        check(
          payload.op === 'goto' && Number.isInteger(payload.base),
          'Viewer only supports navigation'
        );
        return reply(board.apply({ op: 'goto', page: payload.page, base: payload.base }));
      }
      if (h.authorization !== 'Bearer ' + key) return reply({ error: 'Controller required' }, 403);
      const data = await body(req, 2 * 1024 * 1024);
      if (path === '/stop') {
        res.setHeader('Connection', 'close');
        res.once('finish', () => setImmediate(exit));
        reply({ ok: true });
        return;
      }
      if (path === '/inspect') return reply(board.inspect(data));
      if (path === '/status') return reply(board.status());
      if (path === '/wait') return reply(await board.wait(data.rev, 3500));
      if (path === '/apply') {
        const receipt = board.apply(data);
        const s = board.status();
        const state =
          s.visible || s.pending || s.connected > s.rendered
            ? await board.wait(receipt.rev, 650)
            : s;
        const metric = board.metrics.at(-1);
        return reply({
          receipt,
          state,
          paintMs:
            metric?.rev === receipt.rev && !receipt.unchanged && !receipt.repeated
              ? metric.paintMs
              : undefined,
        });
      }
    }
    reply({ error: 'Not found' }, 404);
  } catch (e) {
    if (!res.headersSent)
      reply(
        {
          error: e.code ? 'Local I/O failed' : String(e.message).slice(0, 225),
          candidates: e.candidates,
          rev: board.rev,
        },
        400
      );
    else res.destroy();
  }
});
server.requestTimeout = 15000;
server.headersTimeout = 8000;
server.maxConnections = 128;
server.on('error', (e) => {
  console.error(e.message);
  process.exit(1);
});
server.listen(port, '127.0.0.1', () => atomicWrite(keyPath, key));
const idle = setInterval(() => {
  if (Date.now() - board.last > 3600000) exit();
}, 30000);
process.on('SIGINT', exit);
process.on('SIGTERM', exit);
