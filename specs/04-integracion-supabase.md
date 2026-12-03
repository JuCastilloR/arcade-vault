# SPEC 04 — Integración base de Supabase en Next.js

> **Status:** Implementado
> **Depends on:** SPEC 03
> **Date:** 2026-12-01
> **Objective:** Dejar Supabase conectado a la app Next.js (dependencias, variables de entorno, clientes de servidor y navegador, `proxy.ts` de sesión y un endpoint de salud), sin autenticación, tablas ni UI nuevas.

## Por qué existe este spec

El proyecto necesita backend para auth y puntuaciones, pero cada una de esas piezas es un spec propio. Esta spec pone solo los cimientos, para que las siguientes (auth, scores, y más adelante realtime y edge functions) no tengan que tocar la infraestructura.

Estado actual (ya hecho, no se rehace):

- Proyecto Supabase en la nube: `https://ebhakvbowxpyeuakgjgm.supabase.co`, sin tablas ni migraciones.
- Existe una clave publicable moderna (`sb_publishable_...`) además de la `anon` legacy. Se usa la publicable.
- La sesión y las puntuaciones son simulaciones en `localStorage` (`av_user`, `av_scores`) en `components/session-provider.tsx`. **No se tocan aquí.**
- `/auth` es un formulario simulado (`components/auth-form.tsx`). **No se toca aquí.**
- `.env.template` ya documenta las variables de Resend y contiene además una línea `SUPABASE_DB_PWD` con un valor real, que no debe estar en un archivo versionado (ver paso 1 y Riesgos).
- No hay dependencias de Supabase ni carpeta `lib/supabase/`.

## Alcance

**Dentro:**

- Dependencias `@supabase/supabase-js` y `@supabase/ssr`.
- Variables de entorno `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` documentadas en `.env.template`, y valores reales en `.env.local`.
- Retirar de `.env.template` el valor real de `SUPABASE_DB_PWD` (dejar el nombre vacío o eliminarlo).
- Cliente de navegador `lib/supabase/client.ts` y cliente de servidor `lib/supabase/server.ts`, sin tipo `Database`.
- `proxy.ts` en la raíz que refresca la sesión de Supabase en cada request, sin proteger ninguna ruta.
- Helper `lib/supabase/proxy.ts` con la lógica de refresco de cookies que usa `proxy.ts`.
- Route Handler `GET /api/health/supabase` que confirma la conexión y se conserva.

**Fuera de alcance (para futuros specs):**

- Autenticación real (registro, login, logout, OAuth, confirmación de email, tabla `profiles`) y reemplazo de `SessionProvider`.
- Tablas, migraciones, RLS y `supabase/migrations/`.
- Puntuaciones reales: tabla `scores`, Salón de la Fama y Home con datos reales.
- Generación de tipos (`types/database.ts` y script `db:types`): llega con la primera tabla.
- Guardar los mensajes de contacto en base de datos.
- Realtime y Edge Functions (planeados a futuro, cada uno en su spec).
- Supabase local (CLI + Docker).
- Proteger rutas en `proxy.ts`.
- Tests automatizados (no hay framework configurado).

## Modelo de datos

Esta feature no introduce estructuras de datos ni tablas. Solo contratos de configuración y un endpoint.

Variables de entorno (`.env.template` documenta los nombres con valores vacíos, nunca secretos):

```
NEXT_PUBLIC_SUPABASE_URL=              # https://<ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=  # clave sb_publishable_... (pública por diseño)
```

La clave publicable es pública por diseño y puede ir en el bundle del cliente. La `service_role` y la contraseña de la base de datos **no** se usan ni se añaden en esta spec.

Contrato de `GET /api/health/supabase`:

| Caso                           | Estado | Cuerpo                                       |
| ------------------------------ | ------ | -------------------------------------------- |
| Supabase responde              | `200`  | `{ "ok": true }`                             |
| Faltan variables de entorno    | `500`  | `{ "ok": false, "error": "not_configured" }` |
| Supabase no responde o rechaza | `502`  | `{ "ok": false, "error": "unreachable" }`    |

Las respuestas no incluyen la URL, la clave ni el mensaje de error crudo.

Módulos nuevos:

```ts
// lib/supabase/client.ts — "use client"-safe
export function createClient(): SupabaseClient;

// lib/supabase/server.ts — usa cookies() de next/headers (async en Next 16)
export async function createClient(): Promise<SupabaseClient>;

// lib/supabase/proxy.ts — recibe NextRequest, devuelve NextResponse con cookies refrescadas
export async function updateSession(
  request: NextRequest,
): Promise<NextResponse>;
```

## Plan de implementación

Antes del paso 1, leer en `node_modules/next/dist/docs/` lo relativo a `proxy.ts` (antes `middleware`), `cookies()` asíncrono, Route Handlers y su interacción con `cacheComponents`, según exige `CLAUDE.md`. Consultar también la guía vigente de Supabase para Next.js con `@supabase/ssr` (`search_docs` del MCP de Supabase).

1. **Dependencias y entorno.** `npm install @supabase/supabase-js @supabase/ssr`. En `.env.template` añadir las dos variables nuevas con comentarios y **eliminar el valor real de `SUPABASE_DB_PWD`**. Poner los valores reales en `.env.local` (URL del proyecto y clave publicable obtenidas con el MCP). Verificación: `npx tsc --noEmit` pasa, `git diff .env.template` no muestra ningún secreto y `.env.local` no aparece en `git status`.
2. **Cliente de navegador.** Crear `lib/supabase/client.ts` con `createBrowserClient`. Verificación: `npx tsc --noEmit` pasa.
3. **Cliente de servidor.** Crear `lib/supabase/server.ts` con `createServerClient` y el manejo de cookies con `await cookies()`. Verificación: `npx tsc --noEmit` pasa.
4. **Proxy de sesión.** Crear `lib/supabase/proxy.ts` con `updateSession` y `proxy.ts` en la raíz que lo invoca, con un `matcher` que excluya estáticos, `_next` e imágenes. No redirige ni bloquea ninguna ruta. Verificación: `npm run dev` arranca y `/`, `/games`, `/about` y `/auth` cargan igual que antes.
5. **Endpoint de salud.** Crear `app/api/health/supabase/route.ts` con `GET`: comprobar variables (500 `not_configured`), crear el cliente de servidor, hacer una petición real a Supabase y devolver 200, o 502 `unreachable` sin filtrar detalles. Verificación: `curl http://localhost:3000/api/health/supabase` devuelve `200 { "ok": true }`.
6. **Verificación final.** Probar el fallo (quitar una variable y luego poner una URL inválida) y correr `npm run lint` y `npm run build`.

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `@supabase/supabase-js` y `@supabase/ssr` figuran en `dependencies` de `package.json`.
- [ ] `.env.template` lista `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` sin valores reales, y no contiene ninguna contraseña ni clave secreta.
- [ ] `.env.local` no aparece en `git status`.
- [ ] `GET /api/health/supabase` devuelve `200 { "ok": true }` con la configuración correcta.
- [ ] Sin `NEXT_PUBLIC_SUPABASE_URL`, el endpoint devuelve `500 { "error": "not_configured" }`.
- [ ] Con una URL inválida, el endpoint devuelve `502 { "error": "unreachable" }`.
- [ ] Ninguna respuesta del endpoint contiene la URL del proyecto, la clave ni el error crudo.
- [ ] `/`, `/games`, `/games/[id]`, `/games/[id]/play`, `/about`, `/auth` y `/salon` cargan sin errores ni avisos de hidratación en la consola.
- [ ] `proxy.ts` no redirige ninguna ruta: todas responden igual que antes de la spec.
- [ ] `lib/supabase/client.ts` y `lib/supabase/server.ts` existen y no se importan desde ningún componente de UI todavía (salvo el endpoint de salud).
- [ ] `components/session-provider.tsx` y `components/auth-form.tsx` no han cambiado.
- [ ] No existe ninguna tabla en `public` ni migración creada por esta spec.

## Decisiones tomadas y descartadas

- **Sí:** esta spec cubre solo la integración base, a elección del usuario. **No:** auth y scores en el mismo spec, que tocaban tres áreas y se dejan para specs propios.
- **Sí:** proyecto Supabase en la nube ya existente. **No:** Supabase local con CLI y Docker, que añade setup innecesario por ahora.
- **Sí:** `@supabase/ssr` con clientes separados de navegador y servidor. **No:** un único cliente `supabase-js`, que no gestiona las cookies de sesión en el servidor de Next.
- **Sí:** clave publicable `sb_publishable_...`. **No:** la `anon` legacy, que es el formato antiguo.
- **Sí:** `proxy.ts` ya incluido, sin proteger rutas, a elección del usuario, para no tocar la infraestructura en el spec de auth. **No:** dejarlo para auth. Consecuencia: ejecuta una petición de refresco de sesión por request aunque aún no haya sesiones.
- **Sí:** clientes sin tipo `Database`; los tipos se generan con la primera tabla, a elección del usuario. **No:** `types/database.ts` vacío ni script `db:types` ahora, que no tendrían contenido.
- **Sí:** endpoint `GET /api/health/supabase` para verificar con `curl`, a elección del usuario, y se conserva en el repo como comprobación de conexión. **No:** borrarlo al final (decisión por defecto, no confirmada: se puede eliminar sin afectar al resto) ni una tabla de prueba con migración.
- **Sí:** no tocar `SessionProvider` ni `/auth`. **No:** migrar la simulación de `localStorage` aquí; es trabajo de la spec de auth.
- **Sí:** retirar `SUPABASE_DB_PWD` real de `.env.template`. **No:** dejar un secreto en un archivo versionado. La contraseña ya estuvo en el archivo y debe considerarse expuesta si se subió al remoto.

## Riesgos

| Riesgo                                                                                         | Mitigación                                                                                                                                              |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SUPABASE_DB_PWD` real está en `.env.template` versionado y puede estar en el historial de git | Eliminar el valor en el paso 1 y rotar la contraseña de la base de datos desde el dashboard de Supabase; limpiar el historial solo si se decide aparte. |
| `proxy.ts` mal configurado interfiere con rutas existentes o con estáticos                     | `matcher` que excluye `_next` y assets; el criterio de aceptación comprueba que todas las rutas cargan igual.                                           |
| `cacheComponents` altera el comportamiento de `cookies()` o del Route Handler                  | Leer los docs antes del paso 1 y verificar el endpoint con `curl` y en `npm run build`.                                                                 |
| Confundir clave publicable con secretos y exponer la `service_role`                            | Esta spec solo usa la publicable con prefijo `NEXT_PUBLIC_`; no se añade ninguna clave secreta.                                                         |
| `@supabase/ssr` cambia la API de cookies (`getAll/setAll`) entre versiones                     | Consultar la documentación vigente (`search_docs`) antes de los pasos 3 y 4.                                                                            |
| Una petición extra por request desde `proxy.ts` añade latencia                                 | Se acepta mientras no haya auth; se revisa en la spec de auth si hace falta limitarlo.                                                                  |

## Lo que **no** está en este spec

- Autenticación real y OAuth.
- Tablas, migraciones, RLS y tipos generados.
- Puntuaciones reales, Salón de la Fama y Home con datos reales.
- Almacenar mensajes de contacto en base de datos.
- Realtime y Edge Functions.
- Supabase local.
- Protección de rutas.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
