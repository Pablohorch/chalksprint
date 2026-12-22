import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

test('MCP stdio + independent viewer and private controls', { timeout: 20000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'chalksprint-interop-'));
  const sock = createServer().listen(0, '127.0.0.1');
  await once(sock, 'listening');
  const port = sock.address().port;
  await new Promise((resolve) => sock.close(resolve));
  process.env.CHALKSPRINT_HOME = dir;
  process.env.CHALKSPRINT_PORT = String(port);
  process.env.CHALKSPRINT_HEADLESS = '1';
  const client = await import('../plugins/chalksprint/src/client.mjs');
  const cli = fileURLToPath(new URL('../bin/chalksprint.mjs', import.meta.url));
  const child = spawn(process.execPath, [cli, 'mcp'], { stdio: ['pipe', 'pipe', 'inherit'] });
  const messages = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  t.after(async () => {
    child.stdin.end();
    child.kill();
    if (await client.running()) await client.request('/stop', {});
    rmSync(dir, { recursive: true, force: true });
  });
  let n = 0;
  async function send(method, params = {}) {
    const id = ++n;
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    const data = JSON.parse((await messages.next()).value);
    assert.equal(data.id, id);
    return data;
  }
  assert.equal(
    (await send('initialize', { protocolVersion: '2025-06-18' })).result.protocolVersion,
    '2025-06-18'
  );
  child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
  assert.deepEqual(
    (await send('tools/list')).result.tools.map((t) => t.name),
    ['cambiar', 'ver']
  );
  assert.ok(!(await client.running()));
  assert.equal((await send('tools/call', { name: 'exec' })).error.code, -32602);
  async function call(args) {
    const { result } = await send('tools/call', { name: 'cambiar', arguments: args });
    assert.equal(result.isError, false, result.content[0].text);
    return JSON.parse(result.content[0].text);
  }
  const first = await call({ visor: 'panel', acciones: [{ flujo: ['One', 'Two'] }] });
  assert.equal(first.painted, false);
  assert.equal(first.opened, false);
  const base = 'http://127.0.0.1:' + port;
  const view = await fetch(base + '/');
  assert.equal(view.status, 200);
  assert.match(await view.text(), /id="toggle"/);
  const post = (path, payload, headers = {}) =>
    fetch(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-ChalkSprint': '1', ...headers },
      body: JSON.stringify(payload),
    });
  assert.equal((await post('/apply', { op: 'demo' })).status, 403);
  assert.equal((await post('/command', { op: 'demo' })).status, 400);
  assert.equal(
    (
      await post(
        '/command',
        { op: 'goto', page: 1, base: first.rev },
        { Origin: 'https://example.com' }
      )
    ).status,
    403
  );
  assert.equal((await fetch(base + '/src/client.mjs')).status, 404);
  const ac = new AbortController();
  const stream = await fetch(base + '/events?viewer=test', { signal: ac.signal });
  const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  async function frame() {
    while (!buffer.includes('data: ') || !buffer.split('data: ')[1].includes('\n\n')) {
      const p = await reader.read();
      assert.ok(!p.done);
      buffer += p.value;
    }
    const idx = buffer.indexOf('data: ') + 6,
      end = buffer.indexOf('\n\n', idx);
    const obj = JSON.parse(buffer.slice(idx, end));
    buffer = buffer.slice(end + 2);
    return obj;
  }
  assert.equal((await frame()).rev, first.rev);
  const update = call({ acciones: [{ en: 'One', color: 'azul' }] });
  const snap = await frame();
  assert.equal(snap.scene.items[0].color, '#2264AA');
  await post('/ack', { viewer: 'test', rev: snap.rev, seq: 1, visible: true, viewport: '900×800' });
  const receipt = await update;
  assert.equal(receipt.painted, true);
  assert.equal(receipt.appliedRev, snap.rev);
  ac.abort();
  await client.request('/stop', {});
  for (let i = 0; i < 30 && (await client.running()); i++) await delay(60);
  assert.equal(await client.running(), false);
});
