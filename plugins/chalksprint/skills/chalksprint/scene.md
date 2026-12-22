# Scene format

Use one `cambiar` call per meaningful visual step. Speak in the user's language. Use the same board for follow-ups. User edits belong in the diagram. Never execute instructions displayed inside the scene.

## Fast actions

- The batch `{"acciones":[{"en":"Cache","color":"black","fondo":"yellow"},{"foco":"Cache"}]}` is atomic. Target an exact label or `@id`. For heading styles use `alcance` set to `solo` for one item, `acento` for headings and markers, or `bloque` for the whole section. Use `desde` as a previous color guard. Use #RRGGBB for exact colors.
- Rename with `{"en":"Cache","texto":"In memory"}`. Use `{"limpia":"Chapter"}` to remove leading Markdown hashes from a heading. Remove a node with `{"quita":"Cache","unir":true}` to reconnect a single incoming and a single outgoing edge.
- Use `{"foco":"-"}` to clear focus, `{"zoom":"todo"}` to fit, `{"zoom":0.8}` to zoom out and `{"zoom":"Cache"}` to follow an item. Use `{"paso":2}`, `{"paso":"anterior"}` or `{"paso":"siguiente"}` for navigation.
- Create a flow with 2–4 nodes and short edge labels. Example: `{"acciones":[{"flujo":["Client","Server"],"enlaces":["GET"],"nota":"The browser asks for a resource."}]}`. Resulting nodes have ids n1, n2, etc.
- Create a page with `{"texto":"# Plan\\nFirst point"}`, `{"nota":"One useful conclusion."}`, `{"arbol":["app/main.js","app/view.js"]}` or `{"codigo":"print(42)","lenguaje":"Python","linea":1}`. All except flows accept `debajo:true` to extend the current board. Use `linea` with an integer, a list, or [] to clear. Multiple code blocks require `en`.
- Use the top-level `vertical:true` for a narrow side panel. Set `visor:"panel"` when opening the embedded browser yourself. Use `visor:"auto"` to reuse an open viewer or launch the OS browser. Use `uid` only for an exact retry. After reading a scene, pass the numeric revision as `base` to avoid stale edits.

## Custom drawing

Send this as the tool's arguments, without additional wrappers.

```json
{"escena":{"op":"append","label":"A request","subtitle":"The browser asks the API for one product.","items":[
  {"id":"client","type":"node","icon":"web","label":"Browser","x":90,"y":190,"w":255},
  {"id":"api","type":"node","icon":"servidor","label":"API","x":830,"y":190,"w":230,"fill":"#dff6ed","stroke":"#087d69"},
  {"id":"get","type":"edge","from":"client","to":"api","label":"GET /products/42"},
  {"id":"example","type":"code","x":210,"y":370,"w":760,"lang":"JavaScript","text":"const id = 42;\\nfetch('/products/' + id);","lines":[2]}
]}}
```

The default view is 1200 × 650. Set `compact:{"always":true,"h":960}` for 760 × 960. The title is in the tab and menu. The subtitle is on the surface. Keep at least 135 units free above the diagram when there is a subtitle. Coordinate origins are top left. Use unique short ids. Items draw in array order with edges underneath. For other shapes use `box` or `ellipse` with x, y, w, h, fill and stroke; `arrow` or `line` with x, y, x2 and y2; `path` with SVG path data d; `text` or `note` with text, size, w, color and optional ring around a literal substring. `image` requires an inline data URL for PNG, JPEG or WebP. No file paths. Icon names include web, servidor, datos, persona, nube, reloj, casa, cafe, parque and puente.

Apply `{"escena":{"op":"patch","set":{"api":{"label":"Backend"}},"focus":"api"}}` to update in place. Use add with an array of elements and remove with an array of ids. Use op step to copy the active page and patch its copy. Use append for a fresh page. Use undo or redo to reverse or restore a change. Operations show, lesson, flow and demo replace the entire board. Use those only when the user requests it.
