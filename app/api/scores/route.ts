import { createAdminClient } from "@/lib/supabase/admin";

const MAX_SCORE = 1_000_000;
const MAX_NAME = 10;

function invalidBody() {
  return Response.json({ ok: false, error: "invalid_body" }, { status: 400 });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return invalidBody();
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return invalidBody();
  }

  const { gameId, playerName, score } = body as Record<string, unknown>;
  if (typeof gameId !== "string" || gameId.length === 0) return invalidBody();
  if (typeof playerName !== "string") return invalidBody();
  const name = playerName.trim().toUpperCase();
  if (name.length < 1 || name.length > MAX_NAME) return invalidBody();
  if (
    typeof score !== "number" ||
    !Number.isInteger(score) ||
    score < 0 ||
    score > MAX_SCORE
  ) {
    return invalidBody();
  }

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SECRET_KEY
  ) {
    return Response.json({ ok: false, error: "not_configured" }, { status: 500 });
  }

  try {
    const supabase = createAdminClient();

    const { data: game, error: gameError } = await supabase
      .from("games")
      .select("id")
      .eq("id", gameId)
      .maybeSingle();
    if (gameError) {
      return Response.json({ ok: false, error: "unreachable" }, { status: 502 });
    }
    if (!game) {
      return Response.json({ ok: false, error: "unknown_game" }, { status: 404 });
    }

    const { error } = await supabase
      .from("scores")
      .insert({ game_id: gameId, player_name: name, score });
    if (error) {
      return Response.json({ ok: false, error: "unreachable" }, { status: 502 });
    }
  } catch {
    return Response.json({ ok: false, error: "unreachable" }, { status: 502 });
  }

  return Response.json({ ok: true }, { status: 201 });
}
