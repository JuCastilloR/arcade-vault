import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import type { Database } from "@/types/database";
import type { Accent, Category } from "@/lib/data";

// Capa de lectura de Supabase (solo servidor). Usa un cliente sin cookies con
// la clave publicable: "use cache" no admite cookies() y estas lecturas son
// públicas (RLS solo permite select).

type GameRow = Database["public"]["Tables"]["games"]["Row"];

// Fila de `games`, con `cat` y `color` estrechados a los tipos de la UI
// (en SQL son text con CHECK, y los tipos generados los dejan como string).
export type Game = Omit<GameRow, "cat" | "color"> & {
  cat: Category;
  color: Accent;
};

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

export interface GameStats {
  best: number;
  plays: number;
}

function createPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase is not configured");
  }
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// Catálogo (campos de `games`): cacheado. Cambia solo por migración.
// Se exporta para las pantallas que no necesitan estadísticas (p. ej. Salón).
export async function getCatalog(): Promise<Game[]> {
  "use cache";
  cacheTag("games");
  cacheLife("hours");

  const { data, error } = await createPublicClient()
    .from("games")
    .select("*")
    .order("sort_order");
  if (error) throw new Error("Failed to load games");
  return data as Game[];
}

// Estadísticas por juego (vista game_stats): sin caché, en cada request.
async function fetchStats(gameId?: string): Promise<Map<string, GameStats>> {
  let query = createPublicClient().from("game_stats").select("*");
  if (gameId) query = query.eq("game_id", gameId);
  const { data, error } = await query;
  if (error) throw new Error("Failed to load game stats");
  const stats = new Map<string, GameStats>();
  for (const row of data) {
    if (row.game_id) {
      stats.set(row.game_id, { best: row.best ?? 0, plays: row.plays ?? 0 });
    }
  }
  return stats;
}

const EMPTY_STATS: GameStats = { best: 0, plays: 0 };

export async function getGames(): Promise<GameWithStats[]> {
  const [games, stats] = await Promise.all([getCatalog(), fetchStats()]);
  return games.map((g) => ({ ...g, ...(stats.get(g.id) ?? EMPTY_STATS) }));
}

export async function getGame(id: string): Promise<GameWithStats | null> {
  const [games, stats] = await Promise.all([getCatalog(), fetchStats(id)]);
  const game = games.find((g) => g.id === id);
  if (!game) return null;
  return { ...game, ...(stats.get(id) ?? EMPTY_STATS) };
}

export async function getGameStats(gameId: string): Promise<GameStats> {
  const stats = await fetchStats(gameId);
  return stats.get(gameId) ?? EMPTY_STATS;
}

// "DD/MM/AAAA" en UTC, para que servidor y cliente coincidan.
function formatDateUTC(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getUTCFullYear()}`;
}

// Orden: score desc; a igual score, gana la partida más antigua.
export async function getTopScores(
  gameId: string,
  limit = 10,
): Promise<TopScore[]> {
  const { data, error } = await createPublicClient()
    .from("scores")
    .select("player_name, score, created_at")
    .eq("game_id", gameId)
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(limit);
  if (error) throw new Error("Failed to load scores");
  return data.map((row, i) => ({
    rank: i + 1,
    name: row.player_name,
    score: row.score,
    date: formatDateUTC(row.created_at),
  }));
}
