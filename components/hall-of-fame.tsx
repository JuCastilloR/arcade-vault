import Link from "next/link";
import type { Game, TopScore } from "@/lib/queries";

const fmt = (n: number) => n.toLocaleString("es-ES");

// Marco del Salón: cabecera, pestañas por juego (enlaces con ?juego=<id>) y,
// debajo, el ranking que reciba como children.
export function HallOfFame({
  games,
  currentId,
  children,
}: {
  games: Pick<Game, "id" | "title">[];
  currentId: string;
  children: React.ReactNode;
}) {
  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel" style={{ fontSize: 10 }}>
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      <div className="hall-tabs">
        {games.map((g) => (
          <Link
            key={g.id}
            href={`/salon?juego=${g.id}`}
            scroll={false}
            aria-current={g.id === currentId ? "page" : undefined}
            className={"chip" + (g.id === currentId ? " active" : "")}
          >
            {g.title}
          </Link>
        ))}
      </div>

      {children}

      <div style={{ textAlign: "center", marginTop: 32 }}>
        <Link href="/games" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}

function PodiumSlot({
  place,
  row,
}: {
  place: 1 | 2 | 3;
  row: TopScore | undefined;
}) {
  const cls = place === 1 ? "gold" : place === 2 ? "silver" : "bronze";
  return (
    <div className={"podium-slot " + cls}>
      {place === 1 && (
        <div
          className="pixel"
          style={{ fontSize: 9, color: "var(--gold)", letterSpacing: "0.18em" }}
        >
          CAMPEÓN
        </div>
      )}
      <div
        className="rank-num"
        style={place === 1 ? { fontSize: 36, marginTop: 4 } : undefined}
      >
        {String(place).padStart(2, "0")}
      </div>
      <div className="name">{row ? row.name : "---"}</div>
      <div className="score" style={place === 1 ? { fontSize: 20 } : undefined}>
        {row ? fmt(row.score) : "---"}
      </div>
      <div className="date">{row ? row.date : "---"}</div>
    </div>
  );
}

function Notice({
  title,
  color,
  children,
}: {
  title: string;
  color: string;
  children?: React.ReactNode;
}) {
  return (
    <div
      role={color === "var(--magenta)" ? "alert" : undefined}
      style={{ textAlign: "center", padding: "64px 16px", color: "var(--ink-faint)" }}
    >
      <div
        className="pixel"
        style={{ fontSize: 14, color, marginBottom: 20, lineHeight: 1.6 }}
      >
        {title}
      </div>
      {children}
    </div>
  );
}

// Podio y tabla del top 10 de un juego, o el estado vacío / de error.
export function HallRanking({
  game,
  rows,
}: {
  game: Pick<Game, "id" | "title">;
  rows: TopScore[] | null; // null = la consulta falló
}) {
  if (rows === null) {
    return (
      <Notice title="NO SE PUDO CARGAR EL RANKING" color="var(--magenta)">
        <div>Recarga la página en unos segundos para intentarlo de nuevo.</div>
      </Notice>
    );
  }

  if (rows.length === 0) {
    return (
      <Notice title="AÚN NO HAY PUNTAJES. ¡SÉ EL PRIMERO!" color="var(--yellow)">
        <Link href={`/games/${game.id}/play`} className="btn lg pulse">
          ▶ JUGAR {game.title}
        </Link>
      </Notice>
    );
  }

  return (
    <>
      <div className="podium">
        <PodiumSlot place={2} row={rows[1]} />
        <PodiumSlot place={1} row={rows[0]} />
        <PodiumSlot place={3} row={rows[2]} />
      </div>

      <div className="hall-table">
        <div className="th">
          <div>RANGO</div>
          <div>JUGADOR</div>
          <div>PUNTUACIÓN</div>
          <div>FECHA</div>
        </div>
        {rows.map((r, i) => (
          <div
            key={r.rank}
            className={
              "tr" +
              (i === 0 ? " top1" : i === 1 ? " top2" : i === 2 ? " top3" : "")
            }
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
            <div className="pl">{r.name}</div>
            <div className="sc">{fmt(r.score)}</div>
            <div className="dt">{r.date}</div>
          </div>
        ))}
      </div>
    </>
  );
}
