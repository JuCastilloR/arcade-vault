# SPEC 06 — Tabla `games` y leaderboard reales en Supabase

> **Status:** Implementado
> **Depends on:** SPEC 01, SPEC 04, SPEC 05
> **Date:** 2026-12-02
> **Objective:** Mover el catálogo de juegos a una tabla `games` de Supabase y guardar las puntuaciones en una tabla `scores` mediante `POST /api/scores`, de modo que el Salón de la Fama y el Detalle del juego muestren un ranking real.

## Por qué existe este spec

Hasta ahora el catálogo (`GAMES` en `lib/data.ts`) y los rankings (`seededScores`) son simulaciones, y las puntuaciones guardadas van a `localStorage["av_scores"]`, que ninguna pantalla lee. SPEC 04 dejó Supabase conectado sin tablas; SPEC 05 hizo jugable el primer juego. Este spec crea el primer esquema real y cierra el ciclo jugar → guardar → ver en el ranking.

Estado actual (ya hecho, no se rehace):

- Supabase conectado: `lib/supabase/client.ts`, `lib/supabase/server.ts`, `lib/supabase/proxy.ts`, `proxy.ts` y `GET /api/health/supabase`. El proyecto no tiene tablas ni `supabase/migrations/`.
- `GAMES` (8 juegos, con `best` y `plays` falsos), `seededScores`, `PLAYERS`, `RECENT_SCORES` y `TOP_TODAY` viven en `lib/data.ts`. `GAMES` lo usan `app/games/[id]/page.tsx`, `app/games/[id]/play/page.tsx`, `components/hall-of-fame.tsx`, `components/library.tsx`, `components/game-card.tsx` y `components/home/home.tsx`.
- `GamePlayer` guarda con `SessionProvider.saveScore(game.id, score, name)` hacia `localStorage["av_scores"]` y muestra "PUNTUACIÓN GUARDADA" de inmediato.
- La sesión (`av_user`) es una simulación. No hay auth real: los puntajes son anónimos.
- Solo ASTEROIDS es jugable; los otros 7 juegos tienen la simulación de SPEC 01.

## Alcance

**Dentro:**

- Migración SQL en `supabase/migrations/` con las tablas `games` y `scores`, la vista `game_stats`, índices, RLS y la siembra de los 8 juegos actuales.
- Tipos generados en `types/database.ts` y script `db:types` en `package.json`; los clientes de `lib/supabase/` pasan a usar el tipo `Database`.
- Cliente de servidor con clave secreta `lib/supabase/admin.ts` (solo servidor) y variable `SUPABASE_SECRET_KEY` documentada vacía en `.env.template`.
- Capa de lectura `lib/queries.ts`: `getGames`, `getGame`, `getTopScores` y `getGameStats`.
- Route Handler `POST /api/scores` con validación en servidor.
- Cliente `lib/scores-client.ts` con `submitScore`, usado por el modal de `GamePlayer`.
- Catálogo desde Supabase en Home, Biblioteca, tarjetas, Detalle, Reproductor y Salón; `GAMES`, `seededScores` y `PLAYERS` desaparecen de `lib/data.ts`.
- Salón de la Fama con datos reales: pestañas por juego mediante `?juego=<id>`, podio, top 10 y estados vacío y de error.
- Detalle del juego con top 10 real, "Partidas" y "Mejor global" reales (derivados de `scores`).
- Modal de fin de juego con estados guardando, guardado y error con reintento.

**Fuera de alcance (para futuros specs):**

- Autenticación real, `profiles` y puntajes ligados a `user_id`. Los puntajes son anónimos con nombre libre.
- Anti-trampas, rate limiting y captcha. El endpoint valida formato y rangos, no la honestidad del puntaje.
- Home con datos reales: `RECENT_SCORES` y `TOP_TODAY` siguen simulados.
- Fila "TU MEJOR MARCA" del Salón (necesita identidad real).
- Mejor puntaje por jugador (el ranking es de todas las partidas).
- Realtime, paginación, filtros por fecha (hoy, semana) y ranking global entre juegos.
- Migrar o importar `av_scores` antiguos de `localStorage`.
- Hacer jugables los otros 7 juegos.
- Panel o CRUD para administrar el catálogo (se edita por migración).
- Tests automatizados (no hay framework configurado).

## Modelo de datos

SQL de la migración `supabase/migrations/<timestamp>_games_and_scores.sql`:

```sql
create table public.games (
  id         text primary key,                       -- slug de la ruta
  title      text not null,
  short      text not null,
  long       text not null,
  cat        text not null check (cat in ('ARCADE','PUZZLE','SHOOTER','VERSUS')),
  cover      text not null,                          -- clase CSS: cover-bricks, ...
  color      text not null check (color in ('cyan','magenta','green','yellow')),
  sort_order int  not null,
  created_at timestamptz not null default now()
);

create table public.scores (
  id          uuid primary key default gen_random_uuid(),
  game_id     text not null references public.games(id) on delete cascade,
  player_name text not null check (char_length(player_name) between 1 and 10),
  score       integer not null check (score between 0 and 1000000),
  created_at  timestamptz not null default now()
);

create index scores_game_score_idx on public.scores (game_id, score desc, created_at);

create view public.game_stats with (security_invoker = true) as
select g.id as game_id,
       coalesce(max(s.score), 0) as best,
       count(s.id)::int          as plays
from public.games g
left join public.scores s on s.game_id = g.id
group by g.id;
```

Seguridad (RLS activado en ambas tablas):

- `games`: política `select` para `anon` y `authenticated`. Sin políticas de escritura.
- `scores`: política `select` para `anon` y `authenticated`. **Sin política de `insert`**: solo `POST /api/scores`, con la clave secreta, puede insertar.
- La siembra inserta los 8 juegos actuales con su `sort_order` (el orden de `GAMES` hoy) y el campo `id` de cada uno (`asteroids`, `bloque-buster`, `caida`, etc.). `scores` empieza vacía.

Tipos de la capa de lectura, en `lib/queries.ts`:

```ts
export type Game = Database["public"]["Tables"]["games"]["Row"];
export interface GameWithStats extends Game {
  best: number; // MAX(score), 0 si no hay partidas
  plays: number; // COUNT(*)
}
export interface TopScore {
  rank: number; // 1..n, asignado al leer
  name: string; // player_name
  score: number;
  date: string; // created_at formateado "DD/MM/AAAA" en UTC
}
export async function getGames(): Promise<GameWithStats[]>; // ordenado por sort_order
export async function getGame(id: string): Promise<GameWithStats | null>;
export async function getTopScores(
  gameId: string,
  limit?: number,
): Promise<TopScore[]>; // limit por defecto 10; orden: score desc, created_at asc
```

Contrato de `POST /api/scores`:

Cuerpo JSON: `{ "gameId": string, "playerName": string, "score": number }`. El servidor recorta (`trim`) y pasa a mayúsculas el nombre y exige un `score` entero entre 0 y 1.000.000.

| Caso                                              | Estado | Cuerpo                                       |
| ------------------------------------------------- | ------ | -------------------------------------------- |
| Insertado                                         | `201`  | `{ "ok": true }`                             |
| JSON inválido, nombre vacío o >10, score inválido | `400`  | `{ "ok": false, "error": "invalid_body" }`   |
| `gameId` no existe en `games`                     | `404`  | `{ "ok": false, "error": "unknown_game" }`   |
| Faltan variables de entorno                       | `500`  | `{ "ok": false, "error": "not_configured" }` |
| Supabase no responde o rechaza                    | `502`  | `{ "ok": false, "error": "unreachable" }`    |

Las respuestas no incluyen la URL, las claves ni el error crudo.

Variable de entorno nueva (`.env.template` solo documenta el nombre, vacío; el valor real va en `.env.local`):

```
SUPABASE_SECRET_KEY=   # clave sb_secret_... — solo servidor, NUNCA con prefijo NEXT_PUBLIC_
```

Salón: `/salon?juego=<id>`. Si falta o no existe el `id`, se usa el primer juego por `sort_order`.

Persistencia local: `localStorage["av_scores"]` deja de escribirse y de leerse. `SessionProvider` pierde `saveScore` y la constante `SCORES_KEY`; conserva `user`, `login` y `signOut`.

Convenciones:

- Desempate del ranking: a igual `score`, gana la partida más antigua.
- Las fechas se formatean en UTC para que servidor y cliente coincidan (sin errores de hidratación).
- Números con `toLocaleString("es-ES")`, como hoy.

## Plan de implementación

Antes del paso 1, leer en `node_modules/next/dist/docs/` lo relativo a `cacheComponents` (`"use cache"`, `cacheLife`, `cacheTag`), datos dinámicos y `Suspense`, `searchParams` asíncrono, Route Handlers y `generateStaticParams`, según exige `CLAUDE.md`. Consultar la guía vigente de Supabase (`search_docs`) sobre RLS, vistas con `security_invoker` y claves `sb_secret_...`. Los cambios de UI (Salón, estados vacíos, modal) siguen `/frontend-design` y la estética CRT existente.

1. **Esquema y siembra.** Crear la migración con tablas, índice, vista, RLS y los 8 juegos, y aplicarla con el MCP (`apply_migration`). Guardar el archivo en `supabase/migrations/`. Verificación: `list_tables` muestra `games` (8 filas) y `scores` (0 filas); `get_advisors` de seguridad no reporta tablas sin RLS; con la clave publicable, `select` sobre `games` funciona y un `insert` en `scores` es rechazado.
2. **Tipos.** Generar `types/database.ts` (`generate_typescript_types`), añadir el script `db:types` a `package.json` y tipar los tres clientes de `lib/supabase/` con `Database`. Verificación: `npx tsc --noEmit` pasa.
3. **Cliente admin.** Añadir `SUPABASE_SECRET_KEY` vacío a `.env.template`, el valor real a `.env.local` y crear `lib/supabase/admin.ts` (solo servidor, `import "server-only"`, sin cookies). Verificación: `npx tsc --noEmit` pasa, `git status` no muestra `.env.local` y ningún archivo de `components/` importa `admin.ts`.
4. **Capa de lectura.** Crear `lib/queries.ts` con `getGames`, `getGame`, `getTopScores` y `getGameStats`. El catálogo (campos de `games`) usa `"use cache"` con `cacheTag("games")`; `best`, `plays` y los rankings se leen sin caché en cada request. Verificación: `npx tsc --noEmit` pasa y una llamada de prueba desde una ruta temporal devuelve los 8 juegos con `best: 0` y `plays: 0` (la ruta temporal se borra antes de commitear).
5. **Catálogo desde Supabase.** Migrar Biblioteca, tarjetas, Home, Detalle y Reproductor a `getGames` / `getGame` (páginas de servidor que pasan datos por props a los componentes cliente). Sustituir `generateStaticParams` y los `GAMES.find` por consultas; `notFound()` para ids inexistentes. Eliminar `GAMES` de `lib/data.ts`. Verificación: `/`, `/games`, `/games/asteroids` y `/games/asteroids/play` cargan igual que antes, `/games/no-existe` devuelve 404 y `npx tsc --noEmit` pasa. En este paso el ranking del Detalle y del Salón sigue con `seededScores`.
6. **Endpoint de scores.** Crear `app/api/scores/route.ts` con `POST`: validar el cuerpo (400), comprobar variables (500), verificar que el juego existe (404), insertar con el cliente admin y devolver 201, o 502 sin filtrar detalles. Verificación: con `curl -X POST` se obtienen 201, 400, 404 y, en `list`/SQL, la fila queda en `scores`.
7. **Guardado desde el modal.** Crear `lib/scores-client.ts` con `submitScore(gameId, playerName, score)` que llama al endpoint y devuelve éxito o error. En `GamePlayer`, el botón GUARDAR pasa por estados (enviando → deshabilitado, éxito → "PUNTUACIÓN GUARDADA", error → mensaje "NO SE PUDO GUARDAR" y el botón queda activo para reintentar). Quitar `saveScore` y `SCORES_KEY` de `SessionProvider`. Verificación: terminar una partida de Asteroids y guardar crea una fila en `scores`; con la red cortada aparece el error y se puede reintentar.
8. **Salón real.** Reescribir `components/hall-of-fame.tsx` y `app/salon/page.tsx`: leer `searchParams.juego`, pestañas como enlaces (`/salon?juego=<id>`), podio y tabla desde `getTopScores(id, 10)`. Con menos de 3 partidas los huecos del podio muestran `---`; sin partidas, mensaje "AÚN NO HAY PUNTAJES. ¡SÉ EL PRIMERO!" con enlace a JUGAR; si la consulta falla, mensaje de error sin romper la página. Eliminar la fila "TU MEJOR MARCA". Verificación: tras guardar un puntaje en ASTEROIDS, `/salon?juego=asteroids` lo muestra de inmediato.
9. **Detalle real.** En `app/games/[id]/page.tsx`, reemplazar `seededScores` por `getTopScores(id, 10)` y mostrar "Partidas" y "Mejor global" desde `game_stats`, con el mismo estado vacío que el Salón. Eliminar `seededScores` y `PLAYERS` de `lib/data.ts` si ya no los usa nadie. Verificación: el Detalle y el Salón muestran el mismo top 10; `npx tsc --noEmit` y `npm run lint` pasan.
10. **Verificación final.** Guardar varios puntajes (incluido un empate), recorrer todas las rutas, probar los casos de error (quitar `SUPABASE_SECRET_KEY`, URL inválida) y correr `npm run lint` y `npm run build`. Las capturas de Playwright van a `.playwright-mcp/screenshots/`.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [ ] La migración está en `supabase/migrations/` y `list_tables` muestra `games` con 8 filas y `scores` con RLS activado.
- [ ] `get_advisors` (seguridad) no reporta tablas sin RLS ni vistas `SECURITY DEFINER` para `games`, `scores` o `game_stats`.
- [ ] Un `insert` en `scores` con la clave publicable es rechazado; un `select` en `games` y `scores` funciona.
- [ ] `.env.template` lista `SUPABASE_SECRET_KEY` vacío, `.env.local` no aparece en `git status` y ningún archivo de `components/` ni `app/**/page.tsx` importa `lib/supabase/admin.ts`.
- [ ] `GAMES`, `seededScores` y `PLAYERS` ya no existen en `lib/data.ts`, y no queda ninguna referencia a ellos en `app/`, `components/` ni `lib/`.
- [ ] La biblioteca sigue mostrando 8 juegos con el orden, filtros y buscador de antes, y `/games/asteroids/play` sigue jugable.
- [ ] `/games/no-existe` y `/games/no-existe/play` devuelven 404.
- [ ] Sin partidas guardadas, el Detalle muestra "Partidas 0" y "Mejor global 0", y `/salon` muestra el mensaje de estado vacío (no el ranking falso).
- [ ] `POST /api/scores` con cuerpo válido devuelve `201 { "ok": true }` y crea una fila con `game_id`, `player_name` en mayúsculas, `score` y `created_at`.
- [ ] `POST /api/scores` devuelve `400 invalid_body` con JSON inválido, nombre vacío o de más de 10 caracteres, `score` negativo, decimal, mayor que 1.000.000 o no numérico.
- [ ] `POST /api/scores` devuelve `404 unknown_game` con un `gameId` que no existe y `500 not_configured` si falta `SUPABASE_SECRET_KEY`.
- [ ] Ninguna respuesta del endpoint contiene la URL del proyecto, las claves ni el error crudo.
- [ ] Al terminar una partida de Asteroids y pulsar GUARDAR PUNTUACIÓN, el botón queda deshabilitado mientras envía y después aparece "PUNTUACIÓN GUARDADA".
- [ ] Con el endpoint fallando, el modal muestra "NO SE PUDO GUARDAR" y GUARDAR sigue activo; al reintentar con éxito se guarda una sola fila.
- [ ] `localStorage["av_scores"]` no se crea ni se modifica al guardar, y `SessionProvider` ya no expone `saveScore`.
- [ ] Un puntaje guardado aparece de inmediato (sin esperar ni limpiar caché) en `/salon?juego=asteroids` y en el panel "MEJORES PUNTUACIONES" de `/games/asteroids`.
- [ ] El Salón y el Detalle ordenan por puntaje descendente; ante un empate, la partida más antigua va primero. Se muestran como máximo 10 filas.
- [ ] El Salón con 1 o 2 partidas muestra `---` en los puestos vacíos del podio y no lanza errores.
- [ ] Las pestañas del Salón cambian la URL a `?juego=<id>`; un `?juego=` inexistente o ausente muestra el primer juego por `sort_order`.
- [ ] El Salón ya no muestra la fila "TU MEJOR MARCA".
- [ ] Las tarjetas de la biblioteca y del Home muestran el "best" real (0 sin partidas).
- [ ] Si la consulta de ranking falla (URL inválida), el Salón muestra un mensaje de error y el resto de la página sigue cargando.
- [ ] La consola no muestra errores ni avisos de hidratación en `/`, `/games`, `/games/asteroids`, `/games/asteroids/play` y `/salon`.
- [ ] `RECENT_SCORES` y `TOP_TODAY` siguen alimentando el Home sin cambios visibles.
- [ ] `proxy.ts` y `GET /api/health/supabase` siguen funcionando igual.

## Decisiones tomadas y descartadas

- **Sí:** un solo spec con `games` + `scores` + leaderboard, a elección del usuario, con pasos commiteables. **No:** dividirlo en dos specs, aunque toca esquema, catálogo, API y UI.
- **Sí:** tabla `games` en Supabase como única fuente de verdad del catálogo, a elección del usuario. **No:** mantener `GAMES` en código para Home y Biblioteca, que dejaría dos fuentes que pueden desincronizarse.
- **Sí:** puntajes anónimos con nombre libre (`player_name`). **No:** auth real y `profiles` en este spec, que es un tema propio; cuando llegue, `scores` ganará una columna `user_id` nullable por migración.
- **Sí:** `best` y `plays` derivados con la vista `game_stats`. **No:** contadores almacenados en `games` con trigger, que duplican datos. Consecuencia: `plays` cuenta solo partidas guardadas, no las jugadas sin guardar.
- **Sí:** `POST /api/scores` con clave secreta de servidor y sin política de `insert` para `anon`, a elección del usuario. **No:** insert directo con RLS desde el navegador, que depende solo de `CHECK` y deja la tabla abierta, ni Server Action. Consecuencia: aparece `SUPABASE_SECRET_KEY`, la primera clave secreta del proyecto; SPEC 04 había excluido secretos y esta spec lo revierte de forma acotada y solo en servidor.
- **Sí:** reemplazar `av_scores` por Supabase y quitar `saveScore` de `SessionProvider`, a elección del usuario. **No:** escribir en ambos sitios ni mantener un respaldo local, que nadie lee.
- **Sí:** ranking con las 10 mejores partidas, con repeticiones de nombre permitidas, a elección del usuario. **No:** mejor puntaje por nombre, porque sin auth dos personas con el mismo nombre se pisarían.
- **Sí:** catálogo con `"use cache"` y estadísticas y rankings sin caché, a elección del usuario. **No:** revalidación de 60 s, que retrasaría ver el puntaje recién guardado.
- **Sí:** el Home mantiene `RECENT_SCORES` y `TOP_TODAY` simulados, a elección del usuario. **No:** migrarlos aquí; "hoy" y "recientes" piden filtros por fecha que no están en el alcance.
- **Sí:** `ranking` arranca vacío y solo se siembran los 8 juegos, a elección del usuario. **No:** puntajes falsos en `scores`, que contaminarían el ranking real.
- **Sí:** pestañas del Salón como enlaces con `?juego=<id>` (decisión por defecto, no confirmada), para que el ranking viva en el servidor y sea compartible. **No:** pestañas con estado de cliente, que obligarían a cargar el ranking de los 8 juegos o a una API de lectura extra.
- **Sí:** eliminar la fila "TU MEJOR MARCA" (decisión por defecto, no confirmada); hoy es un dato inventado y sin identidad real no se puede calcular. **No:** conservarla simulada junto a un ranking real.
- **Sí:** `scores.id` UUID y `game_id` con `on delete cascade`. **No:** `bigint identity`, sin motivo para exponer secuencias.
- **Sí:** migraciones versionadas en `supabase/migrations/` aplicadas con el MCP. **No:** SQL manual en el dashboard, que no deja rastro en el repo.
- **Sí:** límite superior de 1.000.000 al puntaje (decisión por defecto, no confirmada); el mejor puntaje simulado actual es 184.220. **No:** sin límite, que permitiría `2147483647` trivialmente.

## Riesgos

| Riesgo                                                                                                | Mitigación                                                                                                                                             |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cualquiera puede enviar un puntaje falso con `curl` al endpoint público                               | Se acepta en este spec (sin auth ni anti-trampas); el endpoint al menos valida formato y rango. Rate limiting y verificación son un spec propio.       |
| `SUPABASE_SECRET_KEY` se filtra al bundle del cliente                                                 | Sin prefijo `NEXT_PUBLIC_`, `import "server-only"` en `admin.ts`, y criterio de aceptación que prohíbe importarlo desde `components/` y páginas.       |
| La clave secreta no está en el entorno de quien implementa (el MCP solo da las publicables)           | El usuario la copia del dashboard de Supabase a `.env.local` antes del paso 3; sin ella el endpoint responde `500 not_configured`.                     |
| `generateStaticParams` y `getGames` hacen peticiones en `npm run build`                               | Si Supabase no es accesible en build, la ruta debe degradar a renderizado bajo demanda y no romper el build; se verifica con `npm run build`.          |
| `cacheComponents` exige `Suspense` o `"use cache"` para datos dinámicos y bloquea el render           | Leer los docs antes del paso 1; catálogo cacheado, estadísticas y rankings dentro de `<Suspense>` con esqueleto; verificar con `npm run build`.        |
| `"use cache"` no admite `cookies()`, que usa el cliente de servidor de SPEC 04                        | El catálogo cacheado usa un cliente de Supabase sin cookies con la clave publicable (decisión de implementación dentro del paso 4).                    |
| Un catálogo cacheado no refleja cambios de `games` hechos por migración                               | `cacheTag("games")` y expiración de `cacheLife`; se invalida por redeploy o `revalidateTag`. Aceptable: el catálogo cambia solo por migración.         |
| Un nombre ofensivo o con markup se guarda y se muestra en el ranking                                  | React escapa el texto; el servidor limita a 10 caracteres. La moderación de nombres queda fuera de alcance.                                            |
| La contraseña de la base de datos o claves quedan en el historial si se copian a archivos versionados | Los valores reales solo van en `.env.local`; `.env.template` lleva únicamente los nombres.                                                             |
| Doble clic en GUARDAR crea dos filas                                                                  | El botón se deshabilita mientras envía y tras el éxito el modal muestra "PUNTUACIÓN GUARDADA" sin el botón; criterio de aceptación de reintento único. |

## Lo que **no** está en este spec

- Autenticación real, `profiles` y puntajes ligados a un usuario.
- Anti-trampas, rate limiting y moderación de nombres.
- Home con datos reales (`RECENT_SCORES`, `TOP_TODAY`).
- Fila "TU MEJOR MARCA" y mejor puntaje por jugador.
- Realtime, paginación y filtros por fecha o ranking global entre juegos.
- Migración de `av_scores` antiguos desde `localStorage`.
- Hacer jugables los otros 7 juegos.
- Panel de administración del catálogo.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
