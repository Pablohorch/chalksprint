# Pizarra MCP

[English](README.md) · [Referencia de órdenes](plugins/pizarra/skills/pizarra/scene.md) · [Licencia MIT](LICENSE)

Pide a Codex o a Claude Code que te explique un tema dibujándolo. Puedes interrumpir, pedir otro ejemplo, señalar una parte o añadir código debajo. Los cambios aparecen en la misma pizarra.

## Copia y pega en Codex

> Instala Pizarra MCP desde el repositorio público https://github.com/Pablohorch/pizarra-mcp en la versión v1.0.0 para mi Codex local. Comprueba Node.js 22 o posterior, registra el MCP con el comando del README y verifica que aparece con `codex mcp get pizarra`. Conserva cualquier configuración previa y avísame si debo abrir un hilo nuevo.

O ejecuta esta orden en tu terminal con Node.js 22+, npm y Codex local.

```sh
npx -y github:Pablohorch/pizarra-mcp#v1.0.0 install codex
```

Abre un **hilo local nuevo** y prueba por voz o por escrito.

> Abre Pizarra en el navegador lateral de Codex. Dibuja una web, una caché y un servidor. Explícame qué pasa la primera vez que pido una foto. Deja el siguiente paso para cuando te pregunte.

Después di «Vuelvo a pedir la misma foto. Marca lo que nos ahorramos» o «Añade un ejemplo de Python debajo y rodea la línea clave».

![Dos caminos al café en la demostración incluida](docs/rutas.png)

## Si prefieres instalarlo como extensión

Elige una vía por aplicación para evitar duplicados. El complemento añade las instrucciones de la habilidad junto con el servidor MCP. La instalación con npx registra el servidor directamente. Ambos usan el mismo motor.

**Codex**

```sh
codex plugin marketplace add Pablohorch/pizarra-mcp --ref v1.0.0
codex plugin add pizarra@pizarra-tools
```

**Claude Code**

```sh
claude plugin install pizarra --marketplace Pablohorch/pizarra-mcp
```

También puedes usar `npx -y github:Pablohorch/pizarra-mcp#v1.0.0 install claude`. Si has descargado el ZIP y lo has descomprimido, entra en la carpeta y ejecuta `node bin/pizarra.mjs install codex` o `node bin/pizarra.mjs install claude`.

## Dónde verlo

En Codex de escritorio, el panel lateral permite seguir el dibujo al lado del chat. En Claude Code o al presentar, usa tu navegador habitual. Al abrir la misma dirección en dos ventanas, se comparte la explicación y cada una conserva su zoom. Si el asistente no puede abrir el panel, pulsa la dirección local que te devuelva.

![El mismo ejemplo con el código a la derecha](docs/codigo.png)

- **⋯** muestra los controles. **Esc** los oculta.
- **← / →** cambia de paso. **F** alterna la pantalla completa. **0** centra el dibujo.
- Con la pizarra enfocada, pulsa **M** justo al terminar de hablar. Ve al menú después del siguiente cambio para consultar el tiempo. Una navegación también consume la marca.

La conversación por voz depende del cliente. El visor no necesita micrófono. La sesión se guarda localmente. Usa `node bin/pizarra.mjs open` desde la carpeta descargada para probar los cinco pasos de ejemplo sin conectar un asistente.

Para quitar la conexión añadida con npx, usa el mismo comando cambiando `install` por `uninstall`. Para el complemento nativo usa `codex plugin remove pizarra@pizarra-tools` o `claude plugin uninstall pizarra@pizarra-tools`. [Detalles de configuración y privacidad](docs/setup.md).
