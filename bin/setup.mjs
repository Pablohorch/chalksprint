import { spawnSync } from 'node:child_process';
import {
  accessSync,
  constants,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
} from 'node:fs';
import { join, delimiter, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { home, version } from '../plugins/chalksprint/src/config.mjs';

const source = fileURLToPath(new URL('../plugins/chalksprint/', import.meta.url));
const dir = join(home, 'versions', version);
const entry = join(dir, 'src', 'mcp.mjs');

function locate(host) {
  const paths = (process.env.PATH || '').split(delimiter).filter(Boolean);
  for (const path of paths) {
    const file = join(path, host + (process.platform === 'win32' ? '.exe' : ''));
    try {
      accessSync(file, constants.X_OK);
      return [resolve(file)];
    } catch {}
    if (process.platform === 'win32') {
      const cli = join(
        path,
        'node_modules',
        host === 'codex' ? '@openai/codex/bin/codex.js' : '@anthropic-ai/claude-code/cli.js'
      );
      if (existsSync(cli)) return [process.execPath, cli];
    }
  }
  if (host === 'codex' && process.platform === 'darwin') {
    for (const app of ['ChatGPT', 'Codex']) {
      const cli =
        '/Applications/' +
        app +
        '.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex';
      if (existsSync(cli)) return [cli];
    }
  }
  throw Error(
    'Install ' + host + ' CLI first, or use the plugin marketplace. No settings changed.'
  );
}

function stage() {
  if (existsSync(entry)) return;
  mkdirSync(dirname(dir), { recursive: true, mode: 0o700 });
  const tmp = mkdtempSync(join(dirname(dir), '.chalksprint-'));
  try {
    for (const part of ['src', 'assets', 'plugin.json']) {
      cpSync(join(source, part), join(tmp, part), { recursive: true, errorOnExist: true });
    }
    cpSync(fileURLToPath(new URL('../LICENSE', import.meta.url)), join(tmp, 'LICENSE'));
    renameSync(tmp, dir);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

export async function configure(action, host) {
  if (!['codex', 'claude'].includes(host)) throw Error('Choose codex or claude.');
  const [file, ...prefix] = locate(host);
  const cx = host === 'codex';
  function run(args) {
    const p = spawnSync(file, [...prefix, ...args], {
      encoding: 'utf8',
      timeout: 25000,
      windowsHide: true,
    });
    if (p.error) throw p.error;
    return { ok: p.status === 0, out: p.stdout.trim(), error: p.stderr.trim() };
  }
  function registration() {
    const r = run(['mcp', 'get', 'chalksprint', ...(cx ? ['--json'] : [])]);
    if (!r.ok) {
      if (/no mcp server named/i.test(r.error + ' ' + r.out)) return 'missing';
      throw Error(
        'Could not inspect ' + host + ' MCP settings. Check ' + host + ' mcp get chalksprint.'
      );
    }
    if (cx) {
      const t = JSON.parse(r.out).transport;
      return t?.type === 'stdio' && t?.args?.length === 1 && t.args[0] === entry ? 'ours' : 'other';
    }
    return r.out.split('\n').some((line) => line.trim() === 'Args: ' + entry) &&
      /Scope: User config/i.test(r.out)
      ? 'ours'
      : 'other';
  }
  if (action === 'install') {
    // Avoid two independent registrations competing for the same MCP name.
    const plugins = run(['plugin', 'list', '--json']);
    if (plugins.ok) {
      let list = [];
      try {
        const parsed = JSON.parse(plugins.out);
        list = cx ? parsed.installed : parsed;
      } catch {}
      if (
        Array.isArray(list) &&
        list.some((p) => (p.id || p.pluginId) === 'chalksprint@chalksprint-tools' && p.enabled)
      ) {
        console.log('The ChalkSprint plugin is already enabled. No settings changed.');
        return;
      }
    }
  }
  const state = registration();
  if (state === 'other')
    throw Error(
      'Another chalksprint registration exists. It was left untouched. Inspect it with ' +
        host +
        ' mcp get chalksprint.'
    );
  if (action === 'uninstall') {
    if (state === 'missing') {
      console.log('No chalksprint registration.');
      return;
    }
    const removed = run(['mcp', 'remove', 'chalksprint', ...(cx ? [] : ['--scope', 'user'])]);
    if (!removed.ok || registration() !== 'missing') throw Error('Could not verify removal.');
    console.log(
      'Removed the ' + host + ' registration. Local lessons and versioned files were kept.'
    );
    return;
  }
  stage();
  if (state === 'missing') {
    const add = run([
      'mcp',
      'add',
      ...(cx ? [] : ['--scope', 'user', '--transport', 'stdio']),
      'chalksprint',
      '--',
      process.execPath,
      entry,
    ]);
    if (!add.ok) throw Error('Registration failed. Check ' + host + ' mcp get chalksprint.');
  }
  if (registration() !== 'ours') throw Error('Registration could not be verified.');
  console.log('ChalkSprint ' + version + ' is registered for ' + host + '. Open a new local chat.');
  console.log(
    cx
      ? 'Try: Use ChalkSprint in the built-in browser to explain a cache.'
      : 'Try: Use ChalkSprint to explain a cache.'
  );
}
