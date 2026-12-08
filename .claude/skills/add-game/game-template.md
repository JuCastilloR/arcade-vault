# Plantilla de spec de juego

Esqueleto que `/add-game` rellena. Sustituir todo `<...>`; borrar secciones que no apliquen explicando por qué. Los pasos y criterios estándar vienen de `platform-contract.md`.

---

```markdown
# SPEC NN — <TÍTULO> jugable en el reproductor

> **Status:** Borrador
> **Depends on:** SPEC 05, SPEC 06
> **Date:** <YYYY-MM-DD de la sesión>
> **Objective:** <Una sola frase: portar/crear <JUEGO> como juego jugable con leaderboard, <reemplazando el placeholder X | como juego nuevo>.>

## Por qué existe este spec

<Qué template o idea origina el juego, qué patrón de SPEC 05/06 se reutiliza y qué decisiones no obvias hay (placeholder, HUD sin vidas, puntaje alto...).>

Estado actual del repo (ya hecho, no se rehace):

- <Catálogo vivo: fila(s) relacionada(s), sort_order, cover.>
- <Registro `PLAYABLE_GAMES` actual, `GamePlayer` y leaderboard ya genéricos.>
- <Template de referencia y su tamaño/estructura.>

## Alcance

**Dentro:**

- Migración `supabase/migrations/<timestamp>_<id>_game.sql`: <insert | update> en `games`.
- Portada `.cover-<id>` en `app/globals.css` <(renombrando `.cover-<viejo>`)>.
- Port a TypeScript en `lib/games/<id>/`: <módulos>.
- `components/games/<id>-canvas.tsx` y entrada `<id>` en `components/games/registry.ts` (`controls`, `lives`).
- <Assets en `public/games/<id>/`.>
- Gameplay <idéntico al template | con estos cambios: ...>.

**Fuera de alcance (para futuros specs):**

- <Sonido, controles táctiles, HiDPI, features del template descartadas...>
- Autenticación, anti-trampas y todo lo ya excluido en SPEC 06.
- Modificar `resources/templates/started-games/<carpeta>/`.
- Tests automatizados.

## Modelo de datos

Fila del catálogo:

\`\`\`ts
{
id: "<id>",
title: "<TÍTULO>",
short: "<...>",
long: "<...>",
cat: "<ARCADE|PUZZLE|SHOOTER|VERSUS>",
cover: "cover-<id>",
color: "<cyan|magenta|green|yellow>",
sort_order: <n>,
}
\`\`\`

Registro:

\`\`\`ts
<id>: { component: <Id>Canvas, controls: "<...>", lives: <false | omitido> },
\`\`\`

Motor `lib/games/<id>/engine.ts`: `start<Game>(canvas, callbacks): { setPaused, stop }`.

Constantes del template que se conservan (valores reales):

\`\`\`ts
<export const ... = ...;>
\`\`\`

Reglas del juego que se conservan tal cual: <lista con números reales: puntos, velocidades, niveles>.

Cambios deliberados respecto al template: <pausa/reinicio/selector/overlays quitados, estado fuera de globals, canvas por parámetro...>.

Puntaje: <cómo se calcula; máximo esperable frente al límite de 1.000.000>.

Convenciones: canvas lógico 800×600, `dt` limitado, `window`/`document` solo en `useEffect` o en el motor.

## Plan de implementación

Antes del paso 1, leer en `node_modules/next/dist/docs/` lo relativo a componentes cliente y `cacheComponents`, según exige `CLAUDE.md`. Los cambios de UI siguen `/frontend-design` y la estética CRT existente.

1. **Catálogo.** <Migración aplicada con el MCP, portada, ajustes de referencias.> Verificación: <...>.
2. **Constantes y utilidades.** Verificación: `npx tsc --noEmit`.
3. **<Entidades / lógica>.** Verificación: `npx tsc --noEmit`.
4. **Entrada.** Verificación: `npx tsc --noEmit`.
5. **Motor: estado y actualización.** Verificación: `npx tsc --noEmit`.
6. **Motor: dibujo y bucle.** Verificación: `npx tsc --noEmit` y `npm run lint`.
7. **Componente y registro.** Verificación: `/games/<id>/play` muestra el juego y un juego simulado sigue igual.
8. **Verificación final.** Partida completa en el navegador, guardar un puntaje y verlo en `/salon?juego=<id>` y `/games/<id>`, 375 px, `npm run lint` y `npm run build`. Capturas en `.playwright-mcp/screenshots/`.

## Criterios de aceptación

<Criterios estándar de platform-contract.md con <id> sustituido> + criterios propios del juego, todos booleanos y con números concretos.

## Decisiones tomadas y descartadas

- **Sí:** <decisión>, a elección del usuario. **No:** <alternativa>, porque <motivo>.
- <Placeholder reemplazado vs juego nuevo; port TS vs iframe; qué se quita del template; sonido; límite de puntaje.>

## Riesgos

| Riesgo                                                                | Mitigación                                                                     |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Strict Mode y re-renders crean dos motores y dos bucles               | Motor en `useEffect` con deps estables, callbacks en refs, `stop()` en cleanup |
| Tras PAUSA el botón conserva el foco y la tecla de acción lo reactiva | `preventDefault` en la tecla y `blur()` del botón tras el clic                 |
| `onGameOver` se dispara dos veces                                     | El motor lo emite una vez; `GamePlayer` ignora si `over` ya es `true`          |
| El catálogo cacheado no refleja la migración                          | Reiniciar `next dev` o invalidar `cacheTag("games")`                           |
| <Assets con rutas / carga asíncrona de sprites>                       | <Mitigación>                                                                   |
| <El puntaje puede superar 1.000.000>                                  | <Decisión>                                                                     |
| <Cambiar `id` de un placeholder con puntajes falla por la FK>         | <Estrategia elegida>                                                           |

## Lo que **no** está en este spec

- <Lista espejo del "Fuera de alcance".>

Cada uno de estos puntos, si se aborda, va en su propio spec.
```
