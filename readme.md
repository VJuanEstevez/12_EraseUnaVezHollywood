# Erase una vez Hollywood

**La alquimia del séptimo arte.** Un juego de combinación al estilo *Alchemy*: mezcla dos elementos
sobre la pantalla de cine y descubre, receta a receta, **131 piezas** de la historia de Hollywood —
directores, actores, actrices, películas y personajes — partiendo de solo tres: `Persona`, `Cámara`
y `Guion`.

- **131 elementos** · **78 combinaciones** (129 resultados posibles, con parejas de receta doble)
- Progreso guardado en el navegador (`localStorage`), sin cuentas ni servidor
- HTML5 semántico + CSS nativo (variables, *nesting*, `rem`) + JavaScript Vanilla con ESM
- Sin frameworks, sin Tailwind, sin paso de build para desarrollar

---

## Cómo se juega

1. **Elige** una butaca del patio (panel inferior) y **suéltala** sobre la pantalla de cine.
2. **Combina** dos fichas: arrastra una sobre otra, o **tócalas por separado** (la primera queda
   seleccionada y la segunda completa la pareja). Con teclado: `Enter`/`Espacio` para colocar y
   seleccionar, `Esc` para deseleccionar.
3. Si hay receta, aparece el resultado con chispas y entra en el archivo; si no, la pareja queda
   **descartada** para siempre y no volverás a intentarla en vano.
4. Busca por nombre con el **buscador** del patio, abre los **acordeones** por categoría y consulta
   el **Archivo de Hollywood** desde el menú.
5. Para empezar de nuevo en pantalla, usa **«Limpiar la pantalla»** (junto al título de la
   pantalla, o desde el menú): retira las fichas sin tocar el progreso guardado.

El menú (☰) reúne: limpiar la pantalla, ver combinaciones, ver el archivo, cómo jugar y reiniciar
el progreso. En la primera visita aparece un tutorial corto; después solo se abre con «Cómo jugar».

---

## Requisitos

- **Node.js 20+**
- **pnpm 12** (gestor de paquetes exclusivo del proyecto; `devEngines` lo descarga solo si falta)

## Instalación y ejecución

```bash
pnpm install      # dependencias
pnpm dev          # servidor de desarrollo en http://localhost:5173
```

| Script | Qué hace |
| --- | --- |
| `pnpm dev` | Servidor de desarrollo de Vite (`src/` como raíz) |
| `pnpm build` | Compila a `dist/` (`base: './'`, sirve desde cualquier ruta) |
| `pnpm preview` | Sirve el resultado de `build` |
| `pnpm validate` | Valida `src/data/game-data.json` (recetas, alcance y catálogo) |
| `pnpm icons` | Genera los SVG del catálogo en `public/icons/` |
| `pnpm smoke` | Prueba end-to-end con Chrome en modo headless (ver *Pendientes*) |

## Estructura

```
src/
├── index.html            Semántica, diálogos y punto de montaje
├── main.js               Arranque, región viva y eventos del bus
├── styles/               Capas de CSS, cargadas en orden desde main.css
│   ├── base.css          :root, reset, tipografía y accesibilidad
│   ├── layout.css        Estructura, cabeceras de panel, rejillas y pie
│   ├── components.css    Botones, leyenda e historial
│   ├── board.css         Pantalla de cine (cortinas, cono, aviso y chispas)
│   ├── tokens.css        Fichas de la pantalla y sus animaciones
│   ├── auditorium.css    Butacas, acordeones y buscador
│   ├── dialog.css        Modales: combinaciones, archivo y bienvenida
│   ├── navigation.css    Marca fija y cajón lateral
│   ├── states.css        Estados is-* y movimiento reducido
│   └── main.css          Únicamente los @import, en orden
├── ui/                   Capa DOM
│   ├── store.js          Estado + persistencia (descubiertos, fallos, historial)
│   ├── bus.js            Eventos de juego (combine:*, element:placed, board:change)
│   ├── dialog.js         Helper de los <dialog> (apertura, cierre, fondo)
│   ├── board.js          Fichas en pantalla, selección y combinación
│   ├── boardLayout.js    Disposición y colisión de las fichas (pura)
│   ├── boardDrag.js      Arrastre y toque dentro de la pantalla
│   ├── boardFx.js        Pista, aviso flotante y chispas
│   ├── auditorium.js     Rejilla de butacas, acordeones y buscador
│   ├── seatDrag.js       Arrastre patio → pantalla
│   ├── catalog.js        Archivo coleccionable (por grupos con contador)
│   ├── historyPanel.js   Carrete de intentos (aciertos y descartes)
│   ├── welcome.js        Tutorial de la primera visita
│   └── navigation.js     Cajón lateral
├── game/                 Lógica pura, sin DOM
│   ├── recipes.js        Índices sobre el JSON: parejas, resultados, catálogo
│   └── boardApi.js       Contrato entre la interfaz y la pantalla
└── data/
    └── game-data.json    Todo el contenido del juego
scripts/                  Validación de datos, iconos y prueba end-to-end
```

## Datos del juego

Todo el contenido vive en `src/data/game-data.json`:

```jsonc
{
  "game":      { "version": 3, "storageKey": "ewh-progress-v3" },
  "categories": { "film": { "label": "Películas", "color": "#34d399" } },
  "elements":  [{ "name": "Guion", "description": "…", "category": "base" }],
  "combination": [{ "a": "Persona", "b": "Guion", "results": ["Actor"] }],
  "catalog":   { "films": ["El padrino", " …"] }
}
```

- `category` debe existir en `categories`; los elementos `base` son los tres iniciales.
- Una pareja (`a` + `b`) solo puede aparecer **una vez**, pero puede tener varios `results`.
- Los ingredientes de cada receta deben ser **alcanzables** antes de usarla (el propio validador lo
  comprueba, así que el juego no se puede bloquear a medias).
- `catalog` agrupa piezas clave para el archivo coleccionable; la etiqueta de cada grupo se deriva
  de la categoría de su primer elemento.

Tras tocar el JSON:

```bash
pnpm validate
```

## Persistencia

Claves de `localStorage`:

| Clave | Contenido |
| --- | --- |
| `ewh-progress-v3` | `{ discovered, failures, history }` — se incrementa al cambiar `game.version` |
| `ewh-welcome-seen` | Marca de que el tutorial ya se mostró |

Si el almacenamiento no está disponible, el juego funciona sin guardar (y sin avisos molestos).

## Accesibilidad

- HTML semántico: `dialog`, `search`, `details`/`summary`, listas reales; **sin ARIA redundante**.
- Región viva (`role="status"`) con los anuncios de descubrimiento, colocación y fallo.
- Alternativa al arrastre: tocar una butaca la coloca en el centro y tocar dos fichas las combina.
- Foco visible de 3 px con contraste alto, enlace de salto al tablero y `Esc` para cerrar/deseleccionar.
- `prefers-reduced-motion` desactiva chispas, sacudidas y transiciones.
- El logotipo flota fijo, pero solo el botón de menú recibe clics (`pointer-events`), así nunca
  tapa una butaca ni el buscador.

## Pendientes

- `scripts/smoke-test.mjs` se escribió contra la versión con Phaser: espera un `<canvas>`, usa la
  API `getData()` de las fichas y una URL con la ruta del proyecto. Hay que actualizarlo antes de
  poder usarlo (no se ejecuta Chrome en modo headless como parte del flujo normal).
- `scripts/generate-icons.mjs` genera SVG en `public/icons/`, pero el HTML todavía no enlaza un
  favicon: ejecútalo con `pnpm icons` y añade `<link rel="icon" …>` cuando quieras usarlos.
