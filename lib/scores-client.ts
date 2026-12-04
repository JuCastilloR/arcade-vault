// Cliente de POST /api/scores (para usar desde componentes cliente).

export type SubmitScoreResult = { ok: true } | { ok: false };

export async function submitScore(
  gameId: string,
  playerName: string,
  score: number,
): Promise<SubmitScoreResult> {
  try {
    const res = await fetch("/api/scores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gameId, playerName, score }),
    });
    return res.ok ? { ok: true } : { ok: false };
  } catch {
    return { ok: false };
  }
}
