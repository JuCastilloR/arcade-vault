import type { Metadata } from "next";
import { Suspense } from "react";
import { Home } from "@/components/home/home";
import { getGames } from "@/lib/queries";

export const metadata: Metadata = {
  title: { absolute: "Arcade Vault · El arcade clásico está de vuelta" },
  description:
    "Juega los mejores clásicos arcade en tu navegador, gratis, y compite en el ranking global.",
};

async function HomeWithGames() {
  const games = await getGames();
  return <Home games={games} />;
}

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <HomeWithGames />
    </Suspense>
  );
}
