import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { readFileSync } from 'node:fs';

const system = process.platform;
const base =
  system === 'darwin'
    ? join(homedir(), 'Library', 'Application Support')
    : system === 'win32'
      ? process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local')
      : process.env.XDG_STATE_HOME || join(homedir(), '.local', 'state');
export const home = resolve(process.env.PIZARRA_HOME || join(base, 'pizarra-mcp'));
export const port = Number(process.env.PIZARRA_PORT || 47839);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid PIZARRA_PORT');
export const authority = '127.0.0.1:' + port,
  origin = 'http://' + authority;
export const version = JSON.parse(
  readFileSync(new URL('../plugin.json', import.meta.url), 'utf8')
).version;
export const session = join(home, 'board-' + port + '.json');
export const keyPath = join(home, 'control-' + port);
