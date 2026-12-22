# <img src="plugins/chalksprint/assets/logo.svg" width="36" alt=""> ChalkSprint

**Talk it through. See it drawn.**

[Español](README.es.md) · [Examples and tool reference](plugins/chalksprint/skills/chalksprint/scene.md) · [MIT](LICENSE)

Turn a conversation with Codex or Claude Code into a live diagram. Ask “What happens if the cache is empty?” and watch the answer take shape on the same board. Zoom in, follow the arrows or highlight the line of code that matters.

Already on 1.x? [Upgrade safely](docs/setup.md#upgrading-from-1x).

## Install in Codex

You need **Node.js 22+**, npm and a local Codex installation. Run this in a terminal, or paste it into a local Codex chat and ask Codex to run it.

```sh
npx -y github:Pablohorch/chalksprint#v2.0.0 install codex
```

Open a **new local chat** and try this.

> Use ChalkSprint in the built-in browser next to this chat. Draw a browser, a cache and a server. Walk me through the first request. When I ask for the next step, highlight what changes on a cache hit.

Prefer a plugin with the bundled skill? [Use the plugin commands below](#native-plugins) instead of installing twice. For Claude Code, use the same npx command with `install claude`.

![The example lesson compares two routes to a café and circles the faster path.](docs/rutas.png)

## How to use it

- **Codex desktop.** Ask for the side panel to keep the drawing and conversation together. If the panel isn't available, open the URL returned by the tool in your browser.
- **Claude Code, terminals and presentations.** Use a normal browser window. Put it on a second screen or press F for full screen.
- **Voice.** Start voice in a supported local host. ChalkSprint receives drawing commands. It never requests microphone permission.
- **Multiple views.** Open the same URL in both windows. The page and content are shared. Each window can zoom and pan independently. Generated flows adapt to the width of each viewer.

Try “Add a Python example below that diagram” and then “Highlight line five in orange.” You can also ask to undo an edit or go back a step.

![The diagram stays in view while the assistant points to the exact line of Python.](docs/codigo.png)

The **⋯** button at the bottom left reveals navigation and zoom. Use the arrow keys to step through a lesson, + and − to zoom, and 0 to fit. To measure a voice edit, focus the board and press M when you finish speaking. The menu shows the time to the next visible revision. A page change also counts. This is a manual timing aid.

## Native plugins

Choose one method per host. The plugin includes the MCP server and instructions for the assistant. The npx installer registers only the MCP server, which has its own instructions. Both run the same code. These are GitHub-hosted plugins, not official directory listings.

### Codex

```sh
codex plugin marketplace add Pablohorch/chalksprint --ref v2.0.0
codex plugin add chalksprint@chalksprint-tools
```

### Claude Code

```sh
claude plugin install chalksprint --marketplace Pablohorch/chalksprint
```

On older versions, run `claude plugin marketplace add Pablohorch/chalksprint` and then `claude plugin install chalksprint@chalksprint-tools`.

## Try it without registering an MCP server

From an extracted release or a clone, with Node.js 22 or later, run the following. No build or dependency installation is needed.

```sh
node bin/chalksprint.mjs open
```

The first session starts with a five-step sample in Spanish. Click **⋯** and play it. To draw without an assistant, run the following in a POSIX shell in the same folder.

```sh
node bin/chalksprint.mjs draw '{"acciones":[{"flujo":["Web","Cache","API"],"enlaces":["GET","Miss"]},{"foco":"Cache"}]}'
```

For another local MCP client, configure a stdio server with command `node` and the absolute path to `plugins/chalksprint/src/mcp.mjs` as its sole argument. See [setup, privacy and removal](docs/setup.md).

## Development

```sh
npm test
npm pack --dry-run
```

The tests use temporary sessions and loopback. No API key, assistant subscription or external service is needed to run them. The viewer uses SVG and server-sent events. The server and MCP adapter use Node built-ins only.
