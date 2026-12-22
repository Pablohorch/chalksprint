#!/usr/bin/env node
import { version } from '../plugins/pizarra/src/config.mjs';

const [cmd = 'mcp', ...args] = process.argv.slice(2);
try {
  if (Number(process.versions.node.split('.')[0]) < 22) throw Error('Use Node.js 22 or later.');
  if (cmd === 'mcp') {
    await import('../plugins/pizarra/src/mcp.mjs');
  } else if (cmd === 'serve') {
    await import('../plugins/pizarra/src/server.mjs');
  } else if (['install', 'uninstall'].includes(cmd)) {
    const { configure } = await import('./setup.mjs');
    await configure(cmd, args[0] || 'codex');
  } else if (['open', 'panel', 'status', 'stop', 'demo', 'draw'].includes(cmd)) {
    const { apply, read, request, running, url } = await import(
      '../plugins/pizarra/src/client.mjs'
    );
    if (cmd === 'stop') {
      if (await running()) await request('/stop', {});
      console.log('Pizarra stopped.');
    } else if (cmd === 'status') console.log(JSON.stringify(await read(), null, 2));
    else if (cmd === 'draw') {
      const input = JSON.parse(args[0]);
      const result = await apply(Array.isArray(input) ? { acciones: input } : input);
      console.log(JSON.stringify(result));
    } else {
      const opt = cmd === 'demo' ? { escena: { op: 'demo' } } : { abrir: true };
      const result = await apply({ ...opt, visor: cmd === 'panel' ? 'panel' : 'browser' });
      console.log('Pizarra ' + version + '  ' + url);
      if (!result.painted) console.log('Open the link in your browser or Codex side panel.');
    }
  } else if (cmd === '--version' || cmd === '-v') console.log(version);
  else if (['--help', '-h', 'help'].includes(cmd))
    console.log(`Pizarra MCP ${version}
  pizarra-mcp install [codex|claude]    Register a local MCP server
  pizarra-mcp uninstall [codex|claude]  Remove that registration
  pizarra-mcp open                     Show the board in the default browser
  pizarra-mcp panel                    Start the viewer, return its URL
  pizarra-mcp draw '<JSON>'            Apply one batch
  pizarra-mcp status | stop | demo     Inspect, stop or load the sample lesson
  pizarra-mcp mcp                      MCP over stdio (default)
  pizarra-mcp serve                    Run the HTTP viewer in the foreground`);
  else throw Error('Unknown command. Try --help.');
} catch (error) {
  console.error('Pizarra: ' + error.message);
  process.exitCode = 1;
}
