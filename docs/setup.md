# Setup and privacy

ChalkSprint is a local MCP server. Use Node.js 22 or newer and run the assistant on the same machine as the viewer. Commands are examples for a terminal. You do not need an npm account.

## What gets installed

The npx command downloads a version from GitHub, copies the runtime into a versioned directory and calls the selected client's official MCP registration command. It uses absolute Node and script paths, so the installation keeps working after the npm cache is cleared. No postinstall hooks or changes to approval preferences are required. Use the CLI for the host you have installed. Codex on macOS can also use its bundled CLI.

The native plugin route uses the host's own marketplace cache. Make sure a `node` executable is on the host's PATH. In either case open a new local chat after installation. If an existing desktop session cannot see the tools, use Settings → MCP servers and restart the connection. In Claude Code, check `/mcp` and the trust settings for your project.

For a direct install, verify registration with `codex mcp get chalksprint` or `claude mcp get chalksprint`. For plugins, use `codex plugin list` or `claude plugin list`. If an existing registration is found, the installer refuses to replace it. Keep just one registration per host. To update a direct installation, stop the old server, unregister with the previous version and run the new installer.

## Local boundaries

- MCP uses stdio. The HTTP viewer listens on `127.0.0.1:47839` by default. There is no cloud relay. Do not expose the port to a network, proxy or tunnel.
- All viewers of this local port share a board and navigation. Anyone who can reach the loopback listener on the computer can view the current page. Use only on a trusted machine. The controller uses a local key for edits. The viewer can navigate but cannot submit arbitrary edits.
- The host assistant can read the board with `ver`. Its own data policy applies to the information you discuss with it. The viewer requests no microphone, camera, tracking or remote assets. Images must be embedded. Text and code are displayed as data.
- The last lesson is saved in a local JSON file. Undo history and recent timing measurements live in server memory. The process exits after one hour without viewer activity or edits. The viewer sends heartbeats while open.
- macOS uses the chalksprint folder under Application Support. Linux uses XDG_STATE_HOME or ~/.local/state. Windows uses LOCALAPPDATA. Set `CHALKSPRINT_HOME` and `CHALKSPRINT_PORT` in the MCP environment to isolate a session. Use a port from 1024 to 65535. Different ports have separate board files.
- If the browser and the server are on different computers, the local URL will not work. Use a local desktop task.

## Remove

For an npx registration:

```sh
npx -y github:Pablohorch/chalksprint#v2.0.0 stop
npx -y github:Pablohorch/chalksprint#v2.0.0 uninstall codex
```

Substitute `claude` when appropriate. For a native plugin run `codex plugin remove chalksprint@chalksprint-tools` or `claude plugin uninstall chalksprint@chalksprint-tools`. Removing a registration keeps your local lesson and the installed runtime files. If you have disconnected every client, you can archive or remove the chalksprint data directory yourself.

## Official references

[Codex MCP](https://learn.chatgpt.com/docs/extend/mcp) · [Codex browser](https://learn.chatgpt.com/docs/browser?surface=app) · [Codex plugins](https://developers.openai.com/plugins/build/plugins) · [Claude Code MCP](https://code.claude.com/docs/en/mcp) · [Claude Code plugins](https://code.claude.com/docs/en/plugins/install) · [npm package specs](https://docs.npmjs.com/cli/using-npm/package-spec/)

## Upgrading from 1.x

The new server, CLI and plugin use the name `chalksprint`. Close the previous local server and remove the old registration before installing 2.x. Both versions use the same local port. An existing 1.x board is read from its original data folder on the same machine. Its content is not uploaded.

For a previous npx installation run these commands first, substituting `claude` for `codex` if needed.

```sh
npx -y github:Pablohorch/chalksprint#v1.0.0 stop
npx -y github:Pablohorch/chalksprint#v1.0.0 uninstall codex
```

For a native plugin, stop the old server and use `codex plugin remove pizarra@pizarra-tools` or `claude plugin uninstall pizarra@pizarra-tools`. Then follow the [current install guide](../README.md). Your previous installation does not update automatically.
