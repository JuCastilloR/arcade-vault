# Contrato de plataforma para juegos jugables

Destilado de SPEC 05 (Asteroids) y SPEC 06 (`games` + leaderboard) y del código actual. Cada spec de juego debe respetarlo.

## Archivos de una integración

| Archivo                                                                                                             | Qué contiene                                                            |
| ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `lib/games/<id>/constants.ts`, `utils.ts`, `entities.ts`, `input.ts`, `engine.ts` (+ los módulos que pida el juego) | Port a TypeScript, sin dependencias de React                            |
| `components/games/<id>-canvas.tsx`                                                                                  | Componente cliente con el `<canvas>`; implementa `PlayableGameProps`    |
| `components/games/registry.ts`                                                                                      | Entrada `PLAYABLE_GAMES[<id>] = { component, controls, lives? }`        |
| `supabase/migrations/<timestamp>_<id>_game.sql`                                                                     | `insert` (juego nuevo) o `update` (reemplazo de placeholder) en `games` |
| `app/globals.css`                                                                                                   | Clase de portada `.cover-<id>` (renombrar si reemplaza placeholder)     |
| `public/games/<id>/`                                                                                                | Sprites y sonidos, si el template los usa                               |

No hay que tocar Salón, Detalle, `lib/queries.ts`, `/api/scores` ni `GamePlayer`: leen cualquier fila de `games` y `PLAYABLE_GAMES`.

## Motor (`lib/games/<id>/engine.ts`)

```ts
export interface GameHandle {
  setPaused: (paused: boolean) => void;
  stop: () => void; // cancela requestAnimationFrame y quita listeners
}
export function start<Game>(
  canvas: HTMLCanvasElement,
  callbacks: Omit<PlayableGameProps, "paused">,
): GameHandle;
```

- Canvas lógico **800×600** escalado por CSS (`.game-canvas`, dentro de `.crt-screen` 4:3). Sin HiDPI.
- Estado, teclas y `justPressed` dentro de la instancia; nada global de módulo; el canvas llega por parámetro (nunca `getElementById`).
- `dt` en segundos, limitado (50 ms en Asteroids). Coordenadas con origen arriba a la izquierda.
- `window` y `document` solo dentro del motor o de `useEffect`, nunca durante el render.
- `stop()` cancela el frame pendiente y hace `dispose()` de la entrada.
- `preventDefault` en las teclas del juego (flechas, Espacio…), salvo si el evento viene de `input`/`textarea` (el modal pide iniciales).
- Se quita del template todo lo que React controla: pausa por teclado, reinicio por teclado, selector de nivel, pantalla de reinicio. El canvas puede conservar su HUD y su texto de GAME OVER sin instrucciones de reinicio.
- Sonido: fuera de alcance salvo decisión explícita.

## Callbacks (`PlayableGameProps`)

- `onScore`, `onLives`, `onLevel`: solo cuando el valor cambia (nunca por frame). Un juego sin vidas o sin niveles simplemente no los llama.
- `onGameOver(finalScore)`: exactamente una vez por partida.
- `paused` lo controla `GamePlayer` (`paused || over`); FIN deja el último frame congelado.
- JUGAR DE NUEVO remonta el componente con otra `key`; el reinicio es siempre por ahí.

## Componente (`<id>-canvas.tsx`)

Copiar el patrón de `components/games/asteroids-canvas.tsx`: callbacks en refs, un solo motor por montaje en `useEffect`, `stop()` en el cleanup, efecto de pausa declarado después del de creación, `aria-label`, `className="game-canvas"`.

## Registro

```ts
<id>: { component: <Id>Canvas, controls: "← → MOVER · ESPACIO ...", lives: false /* si no hay vidas */ },
```

`controls` es el texto de la línea bajo el CRT. `lives: false` oculta "Vidas" del HUD de React.

## Catálogo y leaderboard

- Fila en `games`: `id` (slug de la ruta), `title`, `short`, `long`, `cat` ∈ `ARCADE|PUZZLE|SHOOTER|VERSUS`, `color` ∈ `cyan|magenta|green|yellow`, `cover` (clase CSS), `sort_order`.
- `scores`: `score` entero 0–1.000.000, `player_name` 1–10 caracteres. Si el juego puede superar 1.000.000, decidir en la spec (migración que sube el `check`, o tope).
- Ranking: score desc, a igual score gana la partida más antigua; top 10 en Salón (`/salon?juego=<id>`) y Detalle.
- Reemplazo de placeholder: migración `update ... where id = '<viejo>'` con nuevo `id`; como `scores.game_id` referencia `games(id)` sin `on update cascade`, **cambiar `id` falla si hay puntajes**. La spec debe resolverlo (comprobar que no hay filas del viejo id, o insertar el nuevo juego y borrar el viejo con su cascade) y avisar de que `RECENT_SCORES` / `TOP_TODAY` de `lib/data.ts` pueden referenciar el id viejo.
- El catálogo está en `"use cache"` con `cacheTag("games")` y `cacheLife("hours")`: tras aplicar la migración hay que reiniciar `next dev` o invalidar el tag.
- Regenerar `types/database.ts` (`npm run db:types`) solo si cambia el esquema, no si solo se insertan filas.

## Criterios de aceptación estándar (copiar a cada spec)

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [ ] La migración está en `supabase/migrations/` y `games` contiene la fila del juego con los valores acordados.
- [ ] `/games/<id>` y `/games/<id>/play` cargan; si se reemplazó un placeholder, el id viejo devuelve 404 y no queda referencia a él en `app/`, `components/` ni `lib/`.
- [ ] La biblioteca muestra el número esperado de juegos con orden, filtros y buscador correctos.
- [ ] En `/games/<id>/play` hay un `<canvas>` de 800×600 dentro de `.crt-screen` y no existe `.game-arena`.
- [ ] Sin tocar ninguna tecla, el puntaje no sube solo.
- [ ] El HUD de React muestra el mismo puntaje (y vidas/nivel, si aplican) que el juego.
- [ ] PAUSA congela el juego y muestra "EN PAUSA"; REANUDAR continúa sin saltos; FIN abre el modal con el puntaje actual y deja el juego congelado.
- [ ] `onGameOver` se dispara una sola vez y abre el modal FIN DEL JUEGO con el puntaje final.
- [ ] JUGAR DE NUEVO reinicia a estado inicial con un solo bucle activo (también con Strict Mode en `npm run dev`).
- [ ] Al pulsar SALIR o cambiar de ruta no quedan listeners ni frames pendientes.
- [ ] Mientras se juega, las teclas del juego no desplazan la página; en el campo de iniciales se pueden escribir espacios.
- [ ] La línea de controles aparece en `/games/<id>/play` con el texto acordado y no en los juegos simulados.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id`, `player_name` en mayúsculas y el mismo `score` del modal, y aparece de inmediato en `/salon?juego=<id>` y en "MEJORES PUNTUACIONES" de `/games/<id>`.
- [ ] Los otros juegos jugables y los simulados siguen funcionando igual.
- [ ] En 375 px no hay scroll horizontal y el canvas mantiene 4:3.
- [ ] La consola no muestra errores ni avisos de hidratación en `/games/<id>/play`.
- [ ] `resources/templates/started-games/<carpeta>/` no ha cambiado.

## Pasos de implementación estándar

1. **Catálogo:** migración + aplicarla con el MCP de Supabase, portada `.cover-<id>`, ajustes de `lib/data.ts` si aplica. Verificar `list_tables`/`/games`.
2. **Constantes y utilidades.**
3. **Entidades / lógica pura** del juego.
4. **Entrada** (`createInput`).
5. **Motor:** estado y `update`.
6. **Motor:** `draw`, bucle, `start<Game>` con `setPaused` y `stop`.
7. **Componente y registro** (+ assets en `public/games/<id>/`).
8. **Verificación final** en navegador con Playwright (capturas en `.playwright-mcp/screenshots/`), incluyendo guardar un puntaje y verlo en Salón y Detalle, y `npm run lint` + `npm run build`.

Cada paso deja el sistema funcional y termina con una verificación (`npx tsc --noEmit` como mínimo).
