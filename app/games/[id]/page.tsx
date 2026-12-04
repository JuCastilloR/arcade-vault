import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getGame, getGames, getTopScores } from "@/lib/queries";

// Ruta bloqueante (sin Suspense). Aun así el shell de PPR se envía antes de
// notFound(), así que el 404 real para ids inexistentes lo garantiza proxy.ts.
export const instant = false;

export async function generateStaticParams() {
  const games = await getGames();
  return games.map((g) => ({ id: g.id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/games/[id]">): Promise<Metadata> {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) return {};
  return { title: game.title, description: game.short };
}

export default function GameDetailPage({ params }: PageProps<"/games/[id]">) {
  return (
    <Suspense fallback={null}>
      <GameDetail params={params} />
    </Suspense>
  );
}

async function GameDetail({ params }: Pick<PageProps<"/games/[id]">, "params">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <div className={"cover-bg " + game.cover}></div>
        </div>
        <div style={{ marginTop: 20 }} className="detail-info">
          <div className="detail-tags">
            <span>{game.cat}</span>
            <span>1 JUGADOR</span>
            <span>TECLADO / TÁCTIL</span>
            <span>RETRO 1985</span>
          </div>
          <h2 className="neon-cyan">{game.title}</h2>
          <p>{game.long}</p>
          <div className="stat-strip">
            <div>
              <div className="l">Partidas</div>
              <div className="v">{game.plays.toLocaleString("es-ES")}</div>
            </div>
            <div>
              <div className="l">Mejor global</div>
              <div
                className="v"
                style={{
                  color: "var(--magenta)",
                  textShadow: "0 0 6px rgba(255,0,110,0.5)",
                }}
              >
                {game.best.toLocaleString("es-ES")}
              </div>
            </div>
            <div>
              <div className="l">Dificultad</div>
              <div
                className="v"
                style={{
                  color: "var(--yellow)",
                  textShadow: "0 0 6px rgba(245,255,0,0.5)",
                }}
              >
                ★ ★ ★ ☆ ☆
              </div>
            </div>
          </div>
          <div className="detail-actions">
            <Link href={`/games/${game.id}/play`} className="btn xl pulse">
              ▶ JUGAR AHORA
            </Link>
            <Link href="/games" className="btn ghost lg">
              VOLVER AL VAULT
            </Link>
          </div>
        </div>
      </div>

      <aside>
        <div className="leaderboard">
          <h3>MEJORES PUNTUACIONES</h3>
          <Suspense fallback={<LeaderboardNote>CARGANDO…</LeaderboardNote>}>
            <Leaderboard gameId={game.id} />
          </Suspense>
        </div>
      </aside>
    </div>
  );
}

function LeaderboardNote({
  color = "var(--ink-faint)",
  children,
}: {
  color?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="pixel"
      style={{ padding: "28px 12px", textAlign: "center", fontSize: 11, lineHeight: 1.7, color }}
    >
      {children}
    </div>
  );
}

// Top 10 en cada request. Si la consulta falla, solo este panel muestra el error.
async function Leaderboard({ gameId }: { gameId: string }) {
  let scores = null;
  try {
    scores = await getTopScores(gameId, 10);
  } catch {
    // scores queda en null → mensaje de error
  }

  if (scores === null) {
    return (
      <LeaderboardNote color="var(--magenta)">
        NO SE PUDO CARGAR EL RANKING
      </LeaderboardNote>
    );
  }
  if (scores.length === 0) {
    return (
      <LeaderboardNote color="var(--yellow)">
        AÚN NO HAY PUNTAJES. ¡SÉ EL PRIMERO!
      </LeaderboardNote>
    );
  }

  return scores.map((r, i) => (
    <div
      key={r.rank}
      className={
        "lb-row" +
        (i === 0 ? " top1" : i === 1 ? " top2" : i === 2 ? " top3" : "")
      }
    >
      <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
      <div className="pl">
        {r.name}
        <div
          style={{
            fontSize: 10,
            color: "var(--ink-faint)",
            letterSpacing: "0.1em",
          }}
        >
          {r.date}
        </div>
      </div>
      <div className="sc">{r.score.toLocaleString("es-ES")}</div>
    </div>
  ));
}
