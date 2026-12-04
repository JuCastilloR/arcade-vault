import type { Metadata } from "next";
import { Suspense } from "react";
import { HallOfFame, HallRanking } from "@/components/hall-of-fame";
import { getCatalog, getTopScores, type Game } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Salón de la Fama",
  description: "Los mejores puntajes de cada juego del Arcade Vault.",
};

// El ranking se lee en cada request. Si falla, solo esta parte muestra el
// error: la cabecera y las pestañas (del catálogo cacheado) siguen cargando.
async function Ranking({ game }: { game: Pick<Game, "id" | "title"> }) {
  let rows = null;
  try {
    rows = await getTopScores(game.id, 10);
  } catch {
    // rows queda en null → HallRanking muestra el estado de error
  }
  return <HallRanking game={game} rows={rows} />;
}

async function Hall({ searchParams }: Pick<PageProps<"/salon">, "searchParams">) {
  const { juego } = await searchParams;
  const requested = Array.isArray(juego) ? juego[0] : juego;
  const games = await getCatalog();
  // Sin ?juego o con un id inexistente: el primer juego por sort_order
  const game = games.find((g) => g.id === requested) ?? games[0];

  return (
    <HallOfFame games={games} currentId={game.id}>
      <Suspense
        fallback={
          <div
            className="pixel"
            style={{ textAlign: "center", padding: "64px 16px", fontSize: 11, color: "var(--ink-faint)" }}
          >
            CARGANDO…
          </div>
        }
      >
        <Ranking game={game} />
      </Suspense>
    </HallOfFame>
  );
}

export default function SalonPage({ searchParams }: PageProps<"/salon">) {
  return (
    <Suspense fallback={null}>
      <Hall searchParams={searchParams} />
    </Suspense>
  );
}
