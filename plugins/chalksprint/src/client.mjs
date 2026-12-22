import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdirSync, readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { home, keyPath, port, origin, version } from './config.mjs';
import { check, isObject, MAX_BYTES } from './scene.mjs';

export const url = origin + '/';
export async function request(path, data) {
  const payload = data === undefined ? null : JSON.stringify(data);
  const headers = {};
  if (payload) {
    headers['content-type'] = 'application/json';
    headers['content-length'] = Buffer.byteLength(payload);
    headers['X-ChalkSprint'] = '1';
    headers.authorization = 'Bearer ' + readFileSync(keyPath, 'utf8');
  }
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path,
        method: payload ? 'POST' : 'GET',
        headers,
        timeout: 5000,
      },
      (res) => {
        const chunks = [];
        let n = 0;
        res.on('data', (chunk) => {
          n += chunk.length;
          if (n > MAX_BYTES + 65536) {
            res.destroy(Error('Unexpected response size'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('error', reject);
        res.on('end', () => {
          try {
            const reply = JSON.parse(Buffer.concat(chunks).toString());
            if (res.statusCode !== 200)
              throw Object.assign(Error(reply.error || 'ChalkSprint request failed'), {
                detail: reply,
              });
            resolve(reply);
          } catch (e) {
            reject(e);
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(Error('Timed out waiting for the local viewer')));
    req.on('error', reject);
    req.end(payload);
  });
}
export async function running(retry = true) {
  try {
    const h = await request('/health');
    check(h.app === 'chalksprint', 'Another service is using ' + url);
    check(
      h.version === version,
      'A different ChalkSprint version is running. Stop it before upgrading.'
    );
    return true;
  } catch (e) {
    if (e.code === 'ECONNREFUSED') return false;
    if (retry && e.code === 'ECONNRESET') return running(false);
    throw e;
  }
}

export async function ensure() {
  if (await running()) return;
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const proc = spawn(process.execPath, [fileURLToPath(new URL('./server.mjs', import.meta.url))], {
    cwd: home,
    stdio: 'ignore',
    detached: true,
    windowsHide: true,
  });
  let problem;
  proc.on('error', (e) => {
    problem = e;
  });
  proc.unref();
  for (let i = 0; i < 80; i++) {
    await delay(35);
    if (await running()) return;
    if (problem) throw problem;
    if (i > 10 && proc.exitCode !== null) break;
  }
  throw Error('Cannot start the local server. Run chalksprint serve for diagnostics.');
}
function launchBrowser() {
  const [cmd, args] =
    process.platform === 'darwin'
      ? ['/usr/bin/open', [url]]
      : process.platform === 'win32'
        ? ['rundll32.exe', ['url.dll,FileProtocolHandler', url]]
        : ['xdg-open', [url]];
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: 'ignore', detached: true, windowsHide: true });
    child.once('error', () => resolve(false));
    child.once('spawn', () => {
      child.unref();
      resolve(true);
    });
  });
}

export async function read(args = {}) {
  if (!(await running())) return { running: false, url };
  return {
    ...(await request('/inspect', {
      detalle: args.detalle === true,
      tiempos: args.tiempos === true,
    })),
    url,
  };
}
export async function apply(args = {}) {
  check(isObject(args), 'Expected object');
  const { acciones, escena, base, uid, vertical, abrir, visor = 'auto' } = args;
  check(['auto', 'panel', 'browser'].includes(visor), 'Use auto, panel or browser');
  check(
    Object.keys(args).every((k) =>
      ['acciones', 'escena', 'base', 'uid', 'vertical', 'abrir', 'visor'].includes(k)
    ),
    'Unexpected field'
  );
  check(acciones === undefined || escena === undefined, 'Choose acciones or escena');
  check(
    acciones !== undefined || escena !== undefined || abrir === true,
    'Send acciones, escena or abrir:true'
  );
  if (escena !== undefined)
    check(isObject(escena) && typeof escena.op === 'string', 'Invalid escena');
  if (uid !== undefined)
    check(typeof uid === 'string' && uid.length > 0, 'Expected a non-empty retry key');
  if (abrir !== undefined) check(typeof abrir === 'boolean', 'Invalid abrir argument');
  if (vertical !== undefined) check(typeof vertical === 'boolean', 'Invalid vertical argument');
  const start = performance.now();
  await ensure();
  let state,
    receipt = {},
    paintMs;
  if (acciones !== undefined || escena !== undefined) {
    const job = escena ?? { op: 'directo', acciones, vertical };
    ({ state, receipt, paintMs } = await request('/apply', {
      ...job,
      ...(base === undefined ? {} : { base }),
      ...(uid ? { uid } : {}),
    }));
  } else state = await request('/status', {});
  const rev = receipt.rev ?? state.rev;
  if (rev === state.rev && !state.visible && state.pending) state = await request('/wait', { rev });
  let opened = false;
  if (
    rev === state.rev &&
    visor !== 'panel' &&
    process.env.CHALKSPRINT_HEADLESS !== '1' &&
    process.env.PIZARRA_HEADLESS !== '1' &&
    (!state.connected ||
      (abrir && visor === 'browser') ||
      ((abrir || visor === 'browser') && !state.visible))
  ) {
    opened = await launchBrowser();
    if (opened) state = await request('/wait', { rev });
  }
  const painted = state.rev === rev && state.visible > 0;
  return {
    url,
    rev: state.rev,
    page: state.page,
    pages: state.pages,
    ...(receipt.rev ? { appliedRev: receipt.rev, changed: receipt.changed, ids: receipt.ids } : {}),
    ...(receipt.unchanged ? { unchanged: true } : {}),
    ...(receipt.repeated ? { repeated: true } : {}),
    painted,
    opened,
    paintMs,
    callMs: Math.round((performance.now() - start) * 100) / 100,
    ...(state.warnings.length ? { warnings: state.warnings } : {}),
    ...(!painted
      ? {
          hint:
            state.rev !== rev
              ? 'A newer change took precedence. Read the current page.'
              : 'Open the returned URL in the built-in browser or a local browser. Do not repeat an applied edit.',
        }
      : {}),
  };
}
