import type { Metadata } from "next";
import { Suspense } from "react";
import { Library } from "@/components/library";
import { getGames } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Biblioteca",
  description: "Explora todos los juegos de Arcade Vault: busca por nombre o filtra por categoría.",
};

async function LibraryWithGames() {
  const games = await getGames();
  return <Library games={games} />;
}

export default function GamesPage() {
  return (
    <Suspense fallback={null}>
      <LibraryWithGames />
    </Suspense>
  );
}
