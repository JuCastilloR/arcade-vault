# SPEC 07 — TETRIS jugable en el reproductor

> **Status:** Implementado
> **Depends on:** SPEC 05, SPEC 06
> **Date:** 2026-12-07
> **Objective:** Portar a TypeScript el Tetris de `resources/templates/started-games/03-tetris` como juego jugable con leaderboard, reemplazando el placeholder CAÍDA del catálogo.

## Por qué existe este spec

SPEC 05 hizo jugable ASTEROIDS y fijó el patrón (motor TS sin React + canvas cliente + registro). SPEC 06 movió el catálogo a Supabase y creó el leaderboard genérico. Este spec es el primer juego que se integra solo con ese patrón: motor, componente, entrada de registro, migración y portada.

Decisiones no obvias:

- CAÍDA (`caida`) es el placeholder equivalente, así que se reemplaza como SPEC 05 hizo con ROCAS → ASTEROIDS. Como `scores.game_id` referencia `games(id)` sin `on update cascade`, cambiar el `id` solo funciona si no hay puntajes de `caida`; hoy `scores` está vacía y la migración lo comprueba y aborta si no lo está.
- El template es un Tetris con una **8.ª pieza propia (N, "tuerca")**: un anillo 3×3 con hueco. **Se descarta en el port** (decisión del usuario durante la implementación): el juego tiene las 7 piezas clásicas.
- Tetris no tiene vidas en el original, pero el HUD de la plataforma las muestra: el usuario decidió que Tetris tiene **una sola vida** y perderla es el fin de la partida. El registro **no** usa `lives: false`.
- El template es una página con dos `<canvas>` (tablero 300×600 y NEXT 120×120) y HUD en el DOM. En la plataforma hay un único canvas de 800×600, así que tablero, NEXT y estadísticas se dibujan en ese canvas.

Estado actual del repo (ya hecho, no se rehace):

- `games` tiene `id = 'caida'`, título `CAÍDA`, `cat = 'PUZZLE'`, `color = 'magenta'`, `cover = 'cover-tetro'`, `sort_order = 2` (migración `20261203000000_games_and_scores.sql`). `scores` está vacía.
- `app/globals.css` define `.cover-tetro` y `.cover-tetro::after` (líneas ~431–447).
- `lib/data.ts` tiene un `RECENT_SCORES` con `gameId: "caida"` (línea 35). Ningún otro archivo de `app/`, `components/` ni `lib/` menciona `caida` ni `cover-tetro`.
- `components/games/registry.ts` ya exporta `PlayableGame` (`component`, `controls`, `lives?`) y solo tiene `asteroids`. `GamePlayer`, `POST /api/scores`, Salón y Detalle ya son genéricos.
- El template son `index.html`, `style.css` y un `game.js` de ~330 líneas con estado en variables globales. No tiene `assets/` ni sonido.

## Alcance

**Dentro:**

- Migración `supabase/migrations/20261207000000_tetris_game.sql`: `update` de la fila `caida` a `tetris` (con guarda que aborta si hay filas en `scores` con `game_id = 'caida'`).
- Portada `.cover-tetris` en `app/globals.css`, renombrando `.cover-tetro` (mismo aspecto).
- Actualizar `RECENT_SCORES` en `lib/data.ts`: `gameId: "caida"` → `"tetris"`.
- Port a TypeScript en `lib/games/tetris/`: `constants.ts`, `utils.ts`, `pieces.ts`, `input.ts` y `engine.ts`.
- `components/games/tetris-canvas.tsx` y entrada `tetris` en `components/games/registry.ts` (`controls`, sin `lives: false`).
- Gameplay idéntico al template: tablero 10×20, 7 piezas (I, O, T, S, Z, J, L), rotación horaria con wall kicks, soft drop, hard drop, pieza fantasma, NEXT, puntuación, niveles y velocidad.
- HUD propio en el canvas (SCORE, LINES, LEVEL, NEXT) que convive con el HUD de React.

**Fuera de alcance (para futuros specs):**

- Sonido y música.
- Controles táctiles y versión móvil jugable.
- Soporte HiDPI del canvas.
- Modo claro/oscuro del template (la app tiene una sola estética CRT).
- Tecla `P` de pausa, botón Reiniciar y overlay de PAUSA/GAME OVER con botón del template: los posee React.
- Hold piece, bolsa de 7 piezas, rotación antihoraria, SRS, retardo de bloqueo y otras mecánicas que el template no tiene.
- Tope o ampliación del límite de 1.000.000 puntos (ver Decisiones).
- Autenticación, anti-trampas y todo lo ya excluido en SPEC 06.
- Modificar `resources/templates/started-games/03-tetris/`.
- Tests automatizados.

## Modelo de datos

Migración `supabase/migrations/20261207000000_tetris_game.sql` (esquema sin cambios; no hay que regenerar `types/database.ts`):

```sql
do $$
begin
  if exists (select 1 from public.scores where game_id = 'caida') then
    raise exception 'Hay puntajes de caida: no se puede cambiar el id';
  end if;
end $$;

update public.games
set id = 'tetris',
    title = 'TETRIS',
    short = 'Encaja las piezas antes de que el techo te aplaste.',
    long = '...', -- texto final en la implementación; menciona que cada 10 líneas sube el nivel
    cover = 'cover-tetris'
where id = 'caida';
```

Fila del catálogo resultante:

```ts
{
  id: "tetris",
  title: "TETRIS",
  short: "Encaja las piezas antes de que el techo te aplaste.",
  long: "<texto en español, ≤ 3 frases, sin prometer features que el juego no tiene>",
  cat: "PUZZLE",
  cover: "cover-tetris",
  color: "magenta",
  sort_order: 2,
}
```

Registro:

```ts
tetris: {
  component: TetrisCanvas,
  controls: "← → MOVER · ↑ ROTAR · ↓ BAJAR · ESPACIO CAÍDA",
},
```

Motor `lib/games/tetris/engine.ts`: `startTetris(canvas, callbacks): { setPaused, stop }`, sin dependencias de React.

Constantes del template que se conservan (valores reales):

```ts
export const COLS = 10;
export const ROWS = 20;
export const BLOCK = 30;
export const LINE_SCORES = [0, 100, 300, 500, 800];
export const COLORS = [
  null,
  "#4dd0e1", // I
  "#ffd54f", // O
  "#ba68c8", // T
  "#81c784", // S
  "#e57373", // Z
  "#90caf9", // J
  "#ffb74d", // L
];
export const PIECES = [
  null,
  [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ], // I
  [
    [2, 2],
    [2, 2],
  ], // O
  [
    [0, 3, 0],
    [3, 3, 3],
    [0, 0, 0],
  ], // T
  [
    [0, 4, 4],
    [4, 4, 0],
    [0, 0, 0],
  ], // S
  [
    [5, 5, 0],
    [0, 5, 5],
    [0, 0, 0],
  ], // Z
  [
    [6, 0, 0],
    [6, 6, 6],
    [0, 0, 0],
  ], // J
  [
    [0, 0, 7],
    [7, 7, 7],
    [0, 0, 0],
  ], // L
];
export const W = 800;
export const H = 600;
```

Disposición del canvas lógico 800×600 (decisión del usuario: el tablero va centrado y NEXT algo a la derecha, sin alinear con él):

- Tablero: `x = 250..550`, `y = 0..600` (300×600, centrado horizontalmente).
- NEXT: caja de 4×4 celdas (120×120) en `x = 590`, `y = 60`, es decir, desplazada a la derecha del tablero y no alineada con su borde superior.
- SCORE, LINES y LEVEL: columna a la izquierda del tablero (`x ≈ 40..230`), con las mismas fuentes monoespaciadas del HUD de ASTEROIDS. Ubicación exacta por defecto, no confirmada: el usuario solo fijó tablero y NEXT.

Reglas del juego que se conservan tal cual:

- Pieza nueva: tipo uniforme entre 1 y 7 (`Math.floor(Math.random() * (PIECES.length - 1)) + 1`), con `x = floor(COLS/2) - floor(ancho/2)` y `y = 0`. Se genera la siguiente (`next`) al aparecer la actual.
- Rotación horaria con wall kicks `[0, -1, 1, -2, 2]` en x; si ninguno cabe, no gira.
- Caída automática cada `dropInterval = max(100, 1000 − (level − 1) × 90)` ms (1000 ms en nivel 1; 100 ms desde el nivel 11). El acumulador se reinicia en cada paso y la caída automática no da puntos.
- Soft drop (↓): baja una fila y suma 1 punto; si no puede bajar, fija la pieza.
- Hard drop (Espacio): baja hasta la pieza fantasma, suma 2 puntos por celda recorrida y fija la pieza.
- Fijar: fusiona la pieza, borra filas completas y genera la siguiente.
- Líneas: puntos `LINE_SCORES[n] × level` con el nivel anterior a subir (100/300/500/800 × nivel para 1/2/3/4 líneas); `level = floor(lines / 10) + 1`.
- Fantasma: pieza actual proyectada hacia abajo, dibujada con `globalAlpha = 0.2`.
- Fin de partida: la pieza recién generada colisiona al aparecer.
- Dibujo del bloque: relleno de `size − 2` px con un resalte superior de 4 px `rgba(255,255,255,0.12)`.

Cambios deliberados respecto al template:

- **Vidas:** el juego tiene 1 vida. `onLives(1)` al iniciar; al terminar, `onLives(0)` y justo después `onGameOver(score)`.
- **Un solo canvas:** el estado deja de ser global; tablero, NEXT y estadísticas se dibujan en el canvas 800×600 recibido por parámetro. Se quita `getElementById`, `localStorage` y el cambio de tema.
- **Cuadrícula:** el template lee `--grid-line` del DOM (`#22222e` en oscuro); el port usa la constante `GRID_LINE = "#22222e"` en `constants.ts`.
- **Pausa y reinicio:** se elimina la tecla `P`, el botón Reiniciar y el overlay del template. `setPaused` congela el bucle y `GamePlayer` muestra "EN PAUSA". Reiniciar es JUGAR DE NUEVO.
- **GAME OVER:** el canvas dibuja "GAME OVER" y `PUNTAJE: <score>` sin instrucciones de reinicio, como SPEC 05. A diferencia del template, el último frame sí se dibuja antes del texto.
- **Tiempo:** el template usa timestamps sin límite; el port mide `dt` en milisegundos limitado a 50 ms por frame, de modo que reanudar tras PAUSA no provoca un salto de caída.
- **Teclado:** `←`, `→` y `↓` actúan también con la repetición del sistema al mantenerlas pulsadas (como el template). `↑`, `X` y Espacio actúan solo en la pulsación inicial (decisión por defecto, no confirmada: así mantener Espacio no encadena hard drops).
- **Entrada:** `preventDefault` en `←`, `→`, `↑`, `↓` y Espacio, y también en `X`, salvo que el evento venga de un `input` o `textarea`.

Callbacks (`PlayableGameProps`): `onScore` y `onLevel` solo cuando cambian (`onLevel(1)` al iniciar), `onLives` como arriba, `onGameOver` una vez. LINES no tiene callback: solo se muestra en el canvas.

Puntaje: suma de drops y líneas según las reglas anteriores. Con el nivel limitado en velocidad desde el nivel 11, un Tetris (4 líneas) en nivel 20 vale 16.000; alcanzar 1.000.000 exige una partida de varios cientos de líneas. El `check` de `scores` (0–1.000.000) no se modifica.

Convenciones: canvas lógico 800×600 escalado por CSS (`.game-canvas` dentro de `.crt-screen`), origen arriba a la izquierda, `window`/`document` solo en el motor o en `useEffect`.

## Plan de implementación

Antes del paso 1, leer en `node_modules/next/dist/docs/` lo relativo a componentes cliente y `cacheComponents`, según exige `CLAUDE.md`. Los cambios de UI siguen `/frontend-design` y la estética CRT existente; los colores de las piezas y la cuadrícula son los del template.

1. **Catálogo.** Crear la migración, aplicarla con el MCP de Supabase, renombrar `.cover-tetro` a `.cover-tetris` en `app/globals.css` y cambiar `"caida"` por `"tetris"` en `RECENT_SCORES`. Reiniciar `next dev` para invalidar la caché `games`. Verificación: `list_tables`/`execute_sql` muestra `tetris` con `sort_order = 2` y ninguna fila `caida`; `/games/tetris` carga y muestra el juego con su portada; `/games/caida` devuelve 404; `npx tsc --noEmit` pasa; no queda `caida` ni `cover-tetro` en `app/`, `components/` ni `lib/`.
2. **Constantes y utilidades.** Crear `lib/games/tetris/constants.ts` (valores de arriba más `GRID_LINE`, posiciones del layout) y `utils.ts` (`createBoard`, `rotateCW`, `randomPiece`). Verificación: `npx tsc --noEmit`.
3. **Piezas y lógica pura.** Crear `lib/games/tetris/pieces.ts` con el tipo `Piece`, `collide(board, shape, ox, oy)`, `tryRotate`, `merge`, `clearLines` (devuelve el número de filas borradas) y `ghostY`. Todo recibe el tablero por parámetro, sin globales. Verificación: `npx tsc --noEmit`.
4. **Entrada.** Crear `lib/games/tetris/input.ts` con `createInput()`, que expone acciones discretas (mover, rotar, bajar, caída) y `dispose()`, y aplica las reglas de repetición y `preventDefault` descritas. Verificación: `npx tsc --noEmit`.
5. **Motor: estado y actualización.** En `engine.ts`: estado de la instancia (tablero, pieza actual, `next`, `score`, `lines`, `level`, `dropInterval`, `dropAccum`, `over`), `spawn`, `lockPiece`, `softDrop`, `hardDrop`, `update(dt)` y los callbacks. Verificación: `npx tsc --noEmit`.
6. **Motor: dibujo y bucle.** `draw` (cuadrícula, tablero, fantasma, pieza actual, NEXT, columna SCORE/LINES/LEVEL, GAME OVER), bucle con `requestAnimationFrame`, `startTetris` con `setPaused` y `stop` (cancela el frame y llama a `dispose()` de la entrada). Verificación: `npx tsc --noEmit` y `npm run lint`.
7. **Componente y registro.** Crear `components/games/tetris-canvas.tsx` siguiendo `asteroids-canvas.tsx` (callbacks en refs, un motor por montaje, `stop()` en el cleanup, efecto de pausa después del de creación, `aria-label`, `className="game-canvas"`) y añadir `tetris` a `registry.ts`. Verificación: `/games/tetris/play` muestra el juego y un juego simulado (p. ej. `/games/serpentina/play`) sigue igual.
8. **Verificación final.** Partida completa en el navegador (mover, rotar, soft/hard drop, borrar líneas, subir de nivel, fin de partida), guardar un puntaje y verlo en `/salon?juego=tetris` y `/games/tetris`, PAUSA y FIN, 375 px, `npm run lint` y `npm run build`. Capturas en `.playwright-mcp/screenshots/`.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [ ] La migración `20261207000000_tetris_game.sql` está en `supabase/migrations/` y `games` contiene `tetris` / `TETRIS` / `PUZZLE` / `magenta` / `cover-tetris` / `sort_order = 2` y ninguna fila con `id = 'caida'`.
- [ ] `/games/tetris` y `/games/tetris/play` cargan; `/games/caida` y `/games/caida/play` devuelven 404, y no queda referencia a `caida` ni `cover-tetro` en `app/`, `components/` ni `lib/`.
- [ ] La biblioteca muestra 8 juegos con orden, filtros y buscador correctos: TETRIS sigue segundo, el chip PUZZLE lo muestra y buscar "caída" no devuelve nada.
- [ ] En `/games/tetris/play` hay un `<canvas>` de 800×600 dentro de `.crt-screen` y no existe `.game-arena`.
- [ ] Sin tocar ninguna tecla durante 5 s el puntaje sigue en 0 y la primera pieza ha bajado (la caída automática no suma puntos).
- [ ] El HUD de React muestra el mismo puntaje, nivel y vidas que el juego: al empezar `0`, nivel `01` y 1 vida.
- [ ] El tablero (300×600) queda centrado horizontalmente en el canvas (`x = 250..550`) y NEXT aparece a su derecha, no alineado con el borde superior del tablero.
- [ ] El canvas muestra SCORE, LINES y LEVEL, que coinciden con el HUD de React en puntaje y nivel.
- [ ] Aparecen las 7 piezas (I, O, T, S, Z, J, L) y ninguna otra, y NEXT muestra siempre la pieza que sale a continuación.
- [ ] ← y → mueven la pieza una columna sin salirse del tablero; mantener la tecla pulsada repite el movimiento.
- [ ] ↑ y X giran la pieza en sentido horario; junto a una pared el giro se desplaza ±1 o ±2 columnas cuando cabe, y si no cabe la pieza no gira.
- [ ] ↓ baja una fila y suma exactamente 1 punto; con la pieza apoyada, ↓ la fija.
- [ ] Espacio deja caer la pieza hasta donde marca el fantasma y suma 2 puntos por celda recorrida; mantener Espacio pulsado no encadena caídas.
- [ ] Completar 1, 2, 3 y 4 líneas suma 100, 300, 500 y 800 puntos × nivel actual.
- [ ] Tras 10 líneas el nivel pasa a 02 (ambos HUD) y el intervalo de caída baja de 1000 ms a 910 ms; en el nivel 11 es 100 ms y no baja más.
- [ ] Cuando una pieza nueva colisiona al aparecer, el canvas muestra GAME OVER con `PUNTAJE: <score>`, el HUD de React pasa a 0 vidas y se abre el modal FIN DEL JUEGO con el mismo puntaje.
- [ ] Pulsar Espacio o cualquier tecla en la pantalla GAME OVER no reinicia la partida.
- [ ] No existe tecla `P` que pause el juego ni modo claro/oscuro; PAUSA es solo el botón del HUD.
- [ ] La línea `← → MOVER · ↑ ROTAR · ↓ BAJAR · ESPACIO CAÍDA` aparece en `/games/tetris/play` y no en los juegos simulados.
- [ ] PAUSA congela la caída y el movimiento y muestra "EN PAUSA"; REANUDAR continúa sin que la pieza salte varias filas.
- [ ] FIN abre el modal con el puntaje actual y deja el juego congelado.
- [ ] `onGameOver` se dispara una sola vez.
- [ ] JUGAR DE NUEVO reinicia a 0 puntos, nivel 01, 1 vida y tablero vacío con un solo bucle activo (también con Strict Mode en `npm run dev`): la pieza no cae más rápido que antes.
- [ ] Al pulsar SALIR o cambiar de ruta no quedan listeners ni frames pendientes.
- [ ] Mientras se juega, las flechas, X y Espacio no desplazan la página; en el campo de iniciales del modal se pueden escribir espacios y la letra X.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'tetris'`, `player_name` en mayúsculas y el mismo `score` del modal, y aparece de inmediato en `/salon?juego=tetris` y en "MEJORES PUNTUACIONES" de `/games/tetris`.
- [ ] ASTEROIDS y los juegos simulados siguen funcionando igual.
- [ ] En 375 px no hay scroll horizontal y el canvas mantiene 4:3.
- [ ] La consola no muestra errores ni avisos de hidratación en `/games/tetris/play`.
- [ ] `resources/templates/started-games/03-tetris/` y las migraciones ya aplicadas no han cambiado.

## Decisiones tomadas y descartadas

- **Sí:** reemplazar CAÍDA por TETRIS (nuevo `id` `tetris`), a elección del usuario, con migración `update` nueva. **No:** añadirlo como juego nuevo, que dejaría dos entradas casi idénticas y un placeholder simulado, ni editar la migración ya aplicada.
- **Sí:** cambiar el `id` con `update` protegido por una guarda, porque `scores` está vacía hoy. **No:** insertar el nuevo y borrar el viejo, innecesario sin puntajes; si en el futuro hubiera filas de `caida`, la migración aborta en vez de perderlas.
- **Sí:** gameplay idéntico al template (fantasma, NEXT, puntuación, niveles) con las 7 piezas clásicas; la pieza N (tuerca) se descarta por decisión del usuario durante la implementación. **No:** adoptar mecánicas modernas (hold, bolsa de 7, SRS), que cambian el juego.
- **Sí:** quitar `P`, Reiniciar, overlay y el cambio de tema, porque React posee pausa y reinicio y la app tiene una sola estética. **No:** conservar el modo claro, que choca con el marco CRT.
- **Sí:** tablero centrado en el canvas y NEXT a la derecha sin alinear, a elección del usuario. **No:** pegar todo a la izquierda.
- **Sí:** SCORE/LINES/LEVEL dibujados a la izquierda del tablero (decisión por defecto, no confirmada), coherente con el HUD propio de ASTEROIDS. **No:** solo el HUD de React, que no muestra LINES.
- **Sí:** una sola vida; perderla termina la partida, a elección del usuario, y el registro no usa `lives: false`. **No:** ocultar "Vidas" del HUD.
- **Sí:** mantener el límite de 1.000.000 del `check` sin tope en el motor (decisión por defecto, no confirmada; el usuario no eligió ninguna de las tres opciones ofrecidas). **No:** tope con `Math.min` ni migración que suba el límite: alcanzar el millón es prácticamente inalcanzable y cambiaría una regla de todos los juegos.
- **Sí:** repetición de teclas en ←, → y ↓ pero no en ↑, X y Espacio (decisión por defecto, no confirmada). **No:** repetir hard drop al mantener Espacio, que fijaría varias piezas por accidente.
- **Sí:** `dt` limitado a 50 ms y último frame dibujado antes de GAME OVER, correcciones menores que el template no tiene. **No:** conservar el `dt` sin tope, que haría caer varias filas tras reanudar.
- **Sí:** port a TypeScript en `lib/games/tetris/` con estado en la instancia. **No:** un `iframe` a `public/` ni variables globales, por las mismas razones de SPEC 05.
- **Sí:** sonido, controles táctiles y HiDPI fuera de alcance. **No:** incluirlos aquí; cada uno es un spec propio.

## Riesgos

| Riesgo                                                                | Mitigación                                                                                                                                          |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Strict Mode y re-renders crean dos motores y dos bucles               | Motor en `useEffect` con deps estables, callbacks en refs, `stop()` en cleanup                                                                      |
| Tras PAUSA el botón conserva el foco y la tecla de acción lo reactiva | `preventDefault` en Espacio y `blur()` del botón tras el clic                                                                                       |
| `onGameOver` se dispara dos veces                                     | El motor lo emite una vez; `GamePlayer` ignora si `over` ya es `true`                                                                               |
| El catálogo cacheado no refleja la migración                          | Reiniciar `next dev` o invalidar `cacheTag("games")` tras aplicarla                                                                                 |
| Cambiar el `id` falla por la FK si aparecen puntajes de `caida`       | La guarda de la migración aborta con un mensaje claro; hoy `scores` está vacía. Si hubiera filas, se decide en otro spec (migrarlas o descartarlas) |
| El motor llama a `onLives(0)` y `onGameOver` fuera de orden           | Se emiten en ese orden dentro del mismo tick; criterio de aceptación sobre HUD con 0 vidas y modal abierto                                          |
| El puntaje supera 1.000.000 y el `POST` falla con 400                 | Se acepta: exige cientos de líneas; si ocurriera, spec propio                                                                                       |
| Repetición de teclas distinta entre sistemas operativos               | Se mantiene el comportamiento del template (repetición del SO); se verifica en el navegador                                                         |
| `RECENT_SCORES` apunta a un id viejo                                  | Se actualiza a `"tetris"` en el paso 1 y se comprueba con búsqueda de `caida`                                                                       |
| Enlaces guardados a `/games/caida` dejan de funcionar                 | Se acepta: devuelve 404 como cualquier id inexistente                                                                                               |

## Lo que **no** está en este spec

- Sonido y música.
- Controles táctiles y versión móvil.
- Soporte HiDPI del canvas.
- Modo claro/oscuro, tecla `P`, botón Reiniciar y overlay del template.
- Hold, bolsa de 7 piezas, SRS, retardo de bloqueo y otras mecánicas nuevas.
- Tope o ampliación del límite de puntaje de 1.000.000.
- Autenticación, anti-trampas y moderación de nombres.
- Modificar el template de referencia.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
