import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';

const system = process.platform;
const base =
  system === 'darwin'
    ? join(homedir(), 'Library', 'Application Support')
    : system === 'win32'
      ? process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local')
      : process.env.XDG_STATE_HOME || join(homedir(), '.local', 'state');
// Preserve boards for users of the original 1.x distribution.
const legacyHome = join(base, 'pizarra-mcp');
export const home = resolve(
  process.env.CHALKSPRINT_HOME ||
    process.env.PIZARRA_HOME ||
    (existsSync(legacyHome) ? legacyHome : join(base, 'chalksprint'))
);
export const port = Number(process.env.CHALKSPRINT_PORT || process.env.PIZARRA_PORT || 47839);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid CHALKSPRINT_PORT');
export const authority = '127.0.0.1:' + port,
  origin = 'http://' + authority;
export const version = JSON.parse(
  readFileSync(new URL('../plugin.json', import.meta.url), 'utf8')
).version;
export const session = join(home, 'board-' + port + '.json');
export const keyPath = join(home, 'control-' + port);
