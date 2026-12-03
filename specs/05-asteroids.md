# SPEC 05 — Asteroids jugable en el reproductor

> **Status:** Implementado
> **Depends on:** SPEC 01
> **Date:** 2026-12-02
> **Objective:** Hacer jugable ASTEROIDS portando a TypeScript el juego de canvas de `resources/templates/started-games/02-asteroids`, que conserva su propio HUD y controles en el canvas y avisa a React del fin de partida, conectado al HUD, la pausa y el modal de guardado del reproductor existente y sustituyendo la entrada placeholder ROCAS del catálogo.

## Por qué existe este spec

La SPEC 01 dejó el reproductor (`components/game-player.tsx`) como una simulación: el puntaje sube solo con un `setInterval` y la arena es decorativa. Ningún juego es real todavía. Este es el primer juego jugable y, por eso, también define el patrón que seguirán los demás: un registro de juegos jugables que el reproductor consulta por `id`.

El template (`resources/templates/started-games/02-asteroids/`) es un clon de Asteroids en canvas puro, con un único `game.js` de unas 510 líneas, estado en variables globales y su propio HUD y pantalla de "GAME OVER" dibujados en el canvas. Para encajar en la app hay que dividirlo en módulos tipados. El canvas conserva su HUD y sus controles y, además, notifica a React (score, vidas, nivel y fin de partida) para que el reproductor muestre su HUD y abra el modal de guardado: conviven los dos HUD.

Estado actual del repo (ya hecho, no se rehace):

- `lib/data.ts` tiene la entrada `id: "rocas"`, título `ROCAS`, categoría `SHOOTER`, color `yellow`, portada `cover-rocas`. Su descripción larga promete OVNIs, que el template no tiene.
- `RECENT_SCORES` en `lib/data.ts` referencia `gameId: "rocas"`. Ningún otro archivo de `app/`, `components/` ni `lib/` menciona `rocas`, salvo las reglas `.cover-rocas` de `app/globals.css`.
- La ruta `/games/[id]/play` ya existe (`app/games/[id]/play/page.tsx`) y renderiza `GamePlayer`, con `generateStaticParams` sobre `GAMES`.
- `GamePlayer` ya gestiona HUD, PAUSA, FIN, modal de fin de juego y `saveScore(game.id, score, name)` hacia `localStorage["av_scores"]`.
- `.crt-screen` ya es un contenedor `4 / 3`, la misma proporción que el canvas del template (800×600).
- `av_scores` solo se escribe; ninguna pantalla lo lee todavía (SPEC 01).

## Alcance

**Dentro:**

- Renombrar la entrada `rocas` a `asteroids` en `lib/data.ts`: `id: "asteroids"`, título `ASTEROIDS`, descripción larga sin OVNIs y portada `cover-asteroids`. Actualizar `RECENT_SCORES` y renombrar las reglas CSS `.cover-rocas` a `.cover-asteroids` en `app/globals.css`.
- Port a TypeScript de la lógica del template en `lib/games/asteroids/`, dividida en `constants.ts`, `utils.ts`, `entities.ts` (`Bullet`, `Asteroid`, `Particle`, `PowerUp`), `ship.ts` (`Ship`), `input.ts` y `engine.ts` (estado, `update`, `draw`, bucle).
- Gameplay idéntico al template: nave con inercia y envolvimiento toroidal, balas, asteroides de 3 tamaños que se dividen, 3 vidas con invencibilidad al reaparecer, niveles progresivos, partículas y power-up de triple disparo.
- Componente cliente `components/games/asteroids-canvas.tsx` con un `<canvas>` de 800×600 lógico que ocupa `.crt-screen`.
- Contrato `PlayableGameProps` en `components/games/types.ts` y registro `components/games/registry.ts` (`id` → componente).
- Cambios en `components/game-player.tsx`: si el `id` está en el registro, renderiza el juego real en vez de la arena simulada, detiene el puntaje simulado y alimenta score, vidas y nivel reales. PAUSA, FIN, modal, guardado y JUGAR DE NUEVO siguen funcionando.
- Línea de controles bajo el CRT para los juegos jugables: `← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR`.
- Estilos mínimos en `app/globals.css` para el canvas y la línea de controles.

**Fuera de alcance (para futuros specs):**

- OVNIs (la descripción de ROCAS los mencionaba; el template no los tiene).
- Controles táctiles y versión móvil jugable.
- Sonido y música.
- Soporte HiDPI/retina del canvas.
- Tecla de pausa por teclado (la pausa es solo el botón PAUSA del HUD).
- Puntuaciones reales: leer `av_scores` en el Salón o el Detalle, y cualquier envío a Supabase.
- Migrar entradas antiguas de `av_scores` con `game: "rocas"` (nunca se leen).
- Hacer jugables los otros 7 juegos; siguen con la simulación actual.
- Tests automatizados (no hay framework configurado).
- Modificar `resources/templates/started-games/02-asteroids/` (es solo referencia).

## Modelo de datos

Entrada del catálogo tras el renombrado (el resto de campos de `Game` no cambia):

```ts
{
  id: "asteroids",
  title: "ASTEROIDS",
  short: "Pulveriza asteroides en gravedad cero.",
  long: "Tu nave triangular flota en vacío absoluto. Dispara y rota para dividir rocas en fragmentos cada vez más pequeños. Un power-up de triple disparo puede salvarte la partida.",
  cat: "SHOOTER",
  cover: "cover-asteroids",
  color: "yellow",
  // best y plays se conservan
}
```

Contrato entre el reproductor y cualquier juego jugable, en `components/games/types.ts`:

```ts
export interface PlayableGameProps {
  paused: boolean; // lo controla GamePlayer (PAUSA, REANUDAR y FIN)
  onScore: (score: number) => void; // solo cuando cambia
  onLives: (lives: number) => void; // solo cuando cambia
  onLevel: (level: number) => void; // solo cuando cambia
  onGameOver: (finalScore: number) => void; // exactamente una vez por partida
}
```

Registro en `components/games/registry.ts`:

```ts
export const PLAYABLE_GAMES: Record<
  string,
  ComponentType<PlayableGameProps>
> = {
  asteroids: AsteroidsCanvas,
};
```

Motor en `lib/games/asteroids/engine.ts`, sin dependencias de React:

```ts
export interface AsteroidsHandle {
  setPaused: (paused: boolean) => void;
  stop: () => void; // cancela el requestAnimationFrame y quita los listeners
}

export function startAsteroids(
  canvas: HTMLCanvasElement,
  callbacks: Omit<PlayableGameProps, "paused">,
): AsteroidsHandle;
```

Constantes (valores del template, en `constants.ts`):

```ts
export const W = 800;
export const H = 600;
export const RADII = [0, 16, 30, 50]; // por tamaño 1, 2, 3
export const SPEEDS = [0, 85, 55, 32];
export const POINTS = [0, 100, 50, 20]; // pequeño 100, mediano 50, grande 20
export const POWERUP_DROP_CHANCE = 0.15;
export const POWERUP_DURATION = 5; // s
export const POWERUP_TTL = 12; // s
export const TRIPLE_SPREAD = 0.18; // rad
```

Reglas del juego que se conservan tal cual:

- Inicio: 3 vidas, nivel 1, 4 asteroides grandes fuera de un radio seguro de 130 px del centro. Cada nivel nuevo genera `3 + nivel` asteroides.
- Nave: radio 12, giro 3.5 rad/s, empuje 260 px/s², fricción 0.987 por frame, invencibilidad de 3 s al reaparecer, 2 s de espera tras morir.
- Bala: velocidad 520 px/s, vida 1.1 s, enfriamiento de 0.2 s entre disparos.
- Colisión nave–asteroide: círculos, con `radio_asteroide * 0.82`. Colisión bala–asteroide: la bala debe entrar en el radio del asteroide.
- Power-up: 15 % de probabilidad al destruir un asteroide, garantizado a la 5.ª destrucción sin haber aparecido; uno por nivel.
- `dt` se limita a 50 ms.

Cambios deliberados respecto al template:

- El canvas conserva su HUD (SCORE, NIVEL, iconos de vidas, contador del triple disparo), sus controles de teclado y el texto "GAME OVER". El HUD de `GamePlayer` convive con él; ambos leen el mismo estado del motor.
- El canvas **notifica** a React vía callbacks (`onScore`, `onLives`, `onLevel`, `onGameOver`); React no controla el estado del juego, salvo la pausa.
- Espacio ya no reinicia desde la pantalla GAME OVER del canvas, y el subtítulo pasa a `PUNTAJE: <score>` sin "ESPACIO PARA REINICIAR". Reiniciar es JUGAR DE NUEVO del modal; así no hay dos caminos de reinicio que desincronicen a React.
- `keys`, `justPressed` y el estado dejan de ser globales de módulo: viven dentro de cada instancia de `startAsteroids`.
- El `<canvas>` ya no se busca con `document.getElementById`; se recibe por parámetro.

Persistencia: sin estructuras nuevas. Al guardar, `SessionProvider.saveScore("asteroids", score, name)` añade un `SavedScore` con `game: "asteroids"` a `localStorage["av_scores"]`.

Convenciones:

- Coordenadas con origen arriba a la izquierda, espacio lógico de 800×600 y velocidades en px/s.
- `window` y `document` solo se tocan dentro de `useEffect` o de `startAsteroids`, nunca durante el render.

## Plan de implementación

Antes del paso 1, leer en `node_modules/next/dist/docs/` lo relativo a componentes cliente, `cacheComponents` y `generateStaticParams`, según exige `CLAUDE.md`. Los cambios de UI (línea de controles y canvas) siguen `/frontend-design` y la estética CRT existente, sin inventar un diseño nuevo.

1. **Catálogo.** Renombrar `rocas` a `asteroids` en `lib/data.ts` (entrada y `RECENT_SCORES`) y `.cover-rocas` a `.cover-asteroids` en `app/globals.css`. Verificación: `npx tsc --noEmit` pasa, `/games/asteroids` carga, `/games/rocas` devuelve 404 y no queda ninguna referencia a `rocas` en `app/`, `components/` ni `lib/`.
2. **Constantes y utilidades.** Crear `lib/games/asteroids/constants.ts` y `utils.ts` (`wrap`, `dist`, `rand`, `randInt`). Verificación: `npx tsc --noEmit` pasa.
3. **Entidades.** Crear `lib/games/asteroids/entities.ts` con `Bullet`, `Asteroid`, `Particle` y `PowerUp`. Cada clase recibe `ctx` en `draw(ctx)` y conserva `update(dt)` y el flag `dead`. Verificación: `npx tsc --noEmit` pasa.
4. **Nave.** Crear `lib/games/asteroids/ship.ts` con `Ship`. `update(dt, keys)` recibe las teclas en vez de leer un global. Verificación: `npx tsc --noEmit` pasa.
5. **Entrada.** Crear `lib/games/asteroids/input.ts` con `createInput()`, que devuelve `{ keys, pressed(code), dispose() }`. Hace `preventDefault` en flechas y Espacio, salvo cuando el evento viene de un `input` o `textarea`. Verificación: `npx tsc --noEmit` pasa.
6. **Motor: estado y actualización.** Crear `lib/games/asteroids/engine.ts` con el estado de la partida, `spawnAsteroids`, `initGame`, `nextLevel`, `killShip` y `update(dt)`. Los callbacks se invocan solo cuando cambian score, vidas o nivel, y `onGameOver` una sola vez. Verificación: `npx tsc --noEmit` pasa.
7. **Motor: dibujo y bucle.** Añadir a `engine.ts` el `draw` completo del template (HUD, iconos de vidas, contador de triple disparo y overlay GAME OVER sin el texto de reinicio), el bucle con `requestAnimationFrame` y `startAsteroids`, con `setPaused` y `stop`. `stop` cancela el frame pendiente y llama a `dispose()` de la entrada. Verificación: `npx tsc --noEmit` y `npm run lint` pasan.
8. **Componente y registro.** Crear `components/games/types.ts`, `components/games/asteroids-canvas.tsx` y `components/games/registry.ts`. El componente crea el motor una sola vez en un `useEffect` (callbacks guardados en refs para no recrearlo), propaga `paused` con otro efecto y llama a `stop()` en el cleanup. Añadir en `app/globals.css` la regla del canvas (`position: absolute; inset: 0; width: 100%; height: 100%`) y de la línea de controles. Verificación: `npx tsc --noEmit` y `npm run lint` pasan.
9. **Integración en el reproductor.** Modificar `components/game-player.tsx`: buscar el `id` en `PLAYABLE_GAMES`; si existe, no ejecutar el `setInterval` simulado, no pintar `.game-arena` y renderizar el componente con `paused={paused || over}`, con una `key` que cambia en cada partida para que JUGAR DE NUEVO lo remonte. Conectar `onScore`, `onLives`, `onLevel` y `onGameOver` (este último abre el modal). Mostrar la línea de controles. Verificación: `/games/asteroids/play` muestra el juego y `/games/invasores/play` sigue con la simulación.
10. **Verificación final.** Jugar una partida completa en el navegador (movimiento, disparo, división, pérdida de vida, fin de partida, guardado y reinicio), probar PAUSA y FIN, comprobar los otros juegos y un ancho de 375 px, y correr `npm run lint` y `npm run build`. Las capturas de Playwright van a `.playwright-mcp/screenshots/`.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [ ] `GAMES` no contiene `rocas` y sí `asteroids` con título `ASTEROIDS` y portada `cover-asteroids`; no queda ninguna referencia a `rocas` en `app/`, `components/` ni `lib/`.
- [ ] `/games/asteroids` y `/games/asteroids/play` cargan; `/games/rocas` y `/games/rocas/play` devuelven 404.
- [ ] La biblioteca sigue mostrando 8 juegos; el chip SHOOTER deja INVASORES y ASTEROIDS, y buscar "aster" deja solo ASTEROIDS.
- [ ] En el Salón y en la actividad reciente del Home, la entrada antes llamada ROCAS aparece como ASTEROIDS.
- [ ] En `/games/asteroids/play` hay un `<canvas>` de 800×600 dentro de `.crt-screen` y no existe ningún elemento `.game-arena`.
- [ ] Sin tocar ninguna tecla, el puntaje permanece en 0 durante 5 s (ya no sube solo).
- [ ] Al empezar hay 3 vidas, nivel 01, 4 asteroides grandes y la nave parpadea (invencible) en el centro.
- [ ] ← y → rotan la nave, ↑ la acelera con inercia, y al cruzar un borde del canvas reaparece por el lado opuesto.
- [ ] Cada pulsación de Espacio dispara una bala, no más de una cada 0.2 s, y mantener Espacio pulsado no dispara en ráfaga.
- [ ] Destruir un asteroide grande suma 20 y genera 2 medianos; uno mediano suma 50 y genera 2 pequeños; uno pequeño suma 100 y no genera nada. Tanto el HUD del canvas como el de React muestran el mismo puntaje acumulado.
- [ ] Chocar con un asteroide fuera del periodo de invencibilidad quita una vida (el canvas muestra un icono de nave menos y el HUD de React un ♥ menos); la nave reaparece centrada tras 2 s y es invencible 3 s.
- [ ] Destruir todos los asteroides sube el nivel (ambos HUD muestran `02`) y genera 5 asteroides grandes; en el nivel 3 genera 6.
- [ ] Al perder la tercera vida el canvas muestra GAME OVER, el motor llama a `onGameOver` una sola vez y se abre el modal FIN DEL JUEGO con una puntuación final igual a la de ambos HUD.
- [ ] El canvas muestra su propio HUD (SCORE, NIVEL, vidas) y siempre coincide con el HUD de React.
- [ ] Pulsar Espacio en la pantalla GAME OVER no reinicia la partida.
- [ ] Al recoger un power-up `3x`, cada disparo genera 3 balas durante 5 s y el canvas muestra el temporizador; tras 5 s vuelve a una bala.
- [ ] PAUSA congela nave, asteroides, balas y partículas y muestra "EN PAUSA"; REANUDAR continúa sin saltos bruscos de movimiento.
- [ ] FIN abre el modal con el puntaje actual y deja el juego congelado detrás.
- [ ] GUARDAR PUNTUACIÓN añade a `localStorage["av_scores"]` una entrada con `game: "asteroids"` y el mismo `score` que muestra el modal.
- [ ] JUGAR DE NUEVO reinicia a 0 puntos, 3 vidas y nivel 01 con un campo de asteroides nuevo, y la nave no responde más rápido que antes (un solo bucle activo, también en `npm run dev` con Strict Mode).
- [ ] Al pulsar SALIR o cambiar de ruta no quedan listeners de teclado ni frames pendientes: en otra página, ← → ↑ y Espacio se comportan como siempre.
- [ ] Mientras se juega, las flechas y Espacio no desplazan la página; en el campo de iniciales del modal se pueden escribir espacios.
- [ ] La línea `← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR` aparece en `/games/asteroids/play` y no en `/games/invasores/play`.
- [ ] `/games/invasores/play` y los otros 6 juegos conservan la simulación: el puntaje sube solo y PAUSA, FIN y guardado funcionan igual que antes.
- [ ] En un ancho de 375 px, `/games/asteroids/play` no tiene scroll horizontal y el canvas mantiene la proporción 4:3.
- [ ] La consola no muestra errores ni avisos de hidratación en `/games/asteroids/play`.
- [ ] `resources/templates/started-games/02-asteroids/` no ha cambiado y `components/session-provider.tsx` no ha cambiado.

## Decisiones tomadas y descartadas

- **Sí:** renombrar la entrada ROCAS a ASTEROIDS (`id: "asteroids"`), a elección del usuario. **No:** añadirlo como juego nuevo, que dejaría dos entradas casi idénticas, ni conservar el slug `rocas`, que no coincide con el nombre pedido.
- **Sí:** port a TypeScript con módulos en `lib/games/asteroids/` y canvas en un componente cliente, a elección del usuario. **No:** un `iframe` a `public/`, que dificulta enviar score y fin de partida al HUD y al guardado, ni un port a JS sin tipar, que rompe la convención del repo.
- **Sí:** registro `PLAYABLE_GAMES` que `GamePlayer` consulta por `id`, a elección del usuario. **No:** una página de juego aparte para Asteroids, que duplica HUD y modal en cada juego, ni reemplazar `GamePlayer`, que rompería los otros 7 juegos simulados.
- **Sí:** gameplay idéntico al template, incluido el power-up de triple disparo, a elección del usuario. **No:** OVNIs, controles táctiles ni sonido, que son features nuevas y van en specs propios.
- **Sí:** conservar el HUD, los controles y el GAME OVER del canvas y que este notifique a React, a elección del usuario; conviven ambos HUD. **No:** borrar el HUD del juego para dejar solo el de React. Consecuencia: la información aparece duplicada; la fuente de verdad es el motor y React solo la refleja.
- **Sí:** quitar solo el reinicio con Espacio del canvas (decisión por defecto, no confirmada). **No:** mantenerlo, porque reiniciaría el juego sin que React lo sepa y dejaría el modal abierto sobre una partida nueva.
- **Sí:** callbacks `onScore`, `onLives` y `onLevel` solo cuando el valor cambia. **No:** notificar en cada frame, que provocaría 60 renders por segundo del reproductor.
- **Sí:** el motor recibe el `canvas` y mantiene todo su estado en la instancia. **No:** conservar las variables globales y `getElementById` del template, que no sobreviven al remontaje de React ni a Strict Mode.
- **Sí:** FIN se resuelve con `paused={paused || over}`, que deja el último frame congelado detrás del modal. **No:** desmontar el canvas al terminar, que deja la pantalla vacía.
- **Sí:** estética vectorial original del template (blanco, power-up cian, llama naranja) dentro del marco CRT. **No:** recolorear con los tokens neón, que cambia el aspecto clásico sin que nadie lo haya pedido.
- **Sí:** `preventDefault` en flechas y Espacio, ignorando eventos que vienen de `input` o `textarea`. **No:** capturar todo el teclado, que impediría escribir espacios en las iniciales del modal.
- **Sí:** canvas lógico de 800×600 escalado por CSS. **No:** adaptar la resolución al tamaño de pantalla, que cambiaría las distancias y la jugabilidad.
- **Sí:** dejar `av_scores` sin migrar. **No:** convertir entradas `rocas` antiguas, porque nada las lee todavía.

## Riesgos

| Riesgo                                                                                       | Mitigación                                                                                                                                                           |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tras pulsar PAUSA el botón conserva el foco y Espacio lo vuelve a activar en vez de disparar | `input.ts` hace `preventDefault` en Espacio; si no basta, el componente quita el foco del botón tras el clic (`blur()`). Se comprueba en el criterio de PAUSA.       |
| Strict Mode y re-renders crean dos motores y dos bucles                                      | El motor se crea en un `useEffect` con dependencias estables, los callbacks viajan en refs y el cleanup siempre llama a `stop()`. Criterio de aceptación específico. |
| `requestAnimationFrame` o listeners quedan activos al salir de la ruta                       | `stop()` cancela el frame pendiente y llama a `dispose()` de la entrada; se comprueba al cambiar de página.                                                          |
| `onGameOver` se dispara dos veces (muerte y FIN a la vez)                                    | El motor lo emite una sola vez y `GamePlayer` ignora la llamada si `over` ya es `true`.                                                                              |
| Errores de hidratación por usar `window`, `document` o `Math.random` durante el render       | El render del componente solo devuelve el `<canvas>`; todo lo demás ocurre dentro de `useEffect`.                                                                    |
| `cacheComponents` altera cómo se prerenderiza la ruta de juego                               | Leer los docs antes del paso 1; el componente es cliente y no hace `fetch`, y se verifica con `npm run build`.                                                       |
| El juego no se puede jugar en móvil (sin teclado)                                            | Queda fuera de alcance de forma explícita; se aborda en un spec de controles táctiles.                                                                               |
| El canvas sin HiDPI se ve borroso en pantallas retina                                        | Se acepta (igual que el template); mejora en un spec posterior.                                                                                                      |
| El enlace de `/games/rocas` guardado por usuarios deja de funcionar                          | Se acepta: la app no está publicada con ese enlace; devuelve 404 como cualquier id inexistente.                                                                      |

## Lo que **no** está en este spec

- OVNIs.
- Controles táctiles y versión móvil.
- Sonido y música.
- Soporte HiDPI del canvas.
- Tecla de pausa por teclado.
- Puntuaciones reales, lectura de `av_scores` y envío a Supabase.
- Migración de entradas antiguas `rocas` en `av_scores`.
- Hacer jugables los otros 7 juegos.
- Modificar el template de referencia.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
