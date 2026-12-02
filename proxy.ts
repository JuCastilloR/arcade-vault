import { NextResponse, type NextRequest } from "next/server";
import { GAMES } from "@/lib/data";
import { updateSession } from "@/lib/supabase/proxy";
// /games/[id] y /games/[id]/play son Partial Prerender: la respuesta empieza a
// enviarse antes de que la página llame a notFound(), así que un id inexistente
// mostraría la pantalla 404 con código 200. Comprobamos el id aquí, antes de
// renderizar, y reescribimos a una ruta sin coincidencia para que Next sirva su
// página 404 con el código 404.
const GAME_IDS = new Set(GAMES.map((g) => g.id));
const GAME_ROUTE = /^\/games\/([^/]+)(?:\/play)?$/;
// Se ejecuta en todas las rutas salvo estáticos e imágenes, para que
// updateSession refresque la sesión de Supabase en cada request.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
export async function proxy(request: NextRequest) {
  const match = GAME_ROUTE.exec(request.nextUrl.pathname);
  if (match && !GAME_IDS.has(decodeURIComponent(match[1]))) {
    return NextResponse.rewrite(new URL("/404", request.url));
  }
  return updateSession(request);
}
