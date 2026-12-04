import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
// /games/[id] y /games/[id]/play son Partial Prerender: la respuesta empieza a
// enviarse antes de que la página llame a notFound(), así que un id inexistente
// mostraría la pantalla 404 con código 200. Comprobamos el id aquí, antes de
// renderizar, y reescribimos a una ruta sin coincidencia para que Next sirva su
// página 404 con el código 404. El id se consulta en la tabla `games` de
// Supabase en cada request (clave publicable; RLS permite el select).
const GAME_ROUTE = /^\/games\/([^/]+)(?:\/play)?$/;
// Se ejecuta en todas las rutas salvo estáticos e imágenes, para que
// updateSession refresque la sesión de Supabase en cada request.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
// Si Supabase no está configurado o no responde, devuelve true: el proxy no
// decide y la página resuelve el 404 con notFound().
async function gameExists(id: string): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return true;
  try {
    const res = await fetch(
      `${url}/rest/v1/games?select=id&id=eq.${encodeURIComponent(id)}&limit=1`,
      {
        headers: { apikey: key },
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      },
    );
    if (!res.ok) return true;
    const rows: unknown = await res.json();
    return Array.isArray(rows) && rows.length > 0;
  } catch {
    return true;
  }
}

export async function proxy(request: NextRequest) {
  const match = GAME_ROUTE.exec(request.nextUrl.pathname);
  if (match && !(await gameExists(decodeURIComponent(match[1])))) {
    return NextResponse.rewrite(new URL("/404", request.url));
  }
  return updateSession(request);
}
