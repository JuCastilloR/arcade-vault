import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
// Refresca la sesión de Supabase en cada request y propaga las cookies.
// No redirige ni bloquea ninguna ruta.
export async function updateSession(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return NextResponse.next({ request });
  }
  let supabaseResponse = NextResponse.next({ request });
  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([k, v]) =>
          supabaseResponse.headers.set(k, v),
        );
      },
    },
  });
  // No ejecutes código entre createServerClient y getClaims(): refresca el
  // token y, si se quita, los usuarios pueden perder la sesión de forma
  // aleatoria con SSR.
  try {
    await supabase.auth.getClaims();
  } catch {
    // Un fallo de Supabase no debe romper la navegación.
  }
  return supabaseResponse;
}
