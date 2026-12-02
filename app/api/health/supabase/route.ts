import { createClient } from "@/lib/supabase/server";
// Comprueba la conexión con Supabase. Las respuestas nunca incluyen la URL,
// la clave ni el mensaje de error crudo.
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return Response.json(
      { ok: false, error: "not_configured" },
      { status: 500 },
    );
  }
  try {
    // El cliente de servidor valida URL y clave al crearse; la petición real
    // va al endpoint de salud de Auth, que no requiere tablas ni sesión.
    await createClient();
    const res = await fetch(new URL("/auth/v1/health", url), {
      headers: { apikey: key },
      cache: "no-store",
    });
    if (!res.ok) {
      return Response.json(
        { ok: false, error: "unreachable" },
        { status: 502 },
      );
    }
  } catch {
    return Response.json({ ok: false, error: "unreachable" }, { status: 502 });
  }
  return Response.json({ ok: true });
}
