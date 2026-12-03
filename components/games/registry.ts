import type { ComponentType } from "react";
import { AsteroidsCanvas } from "./asteroids-canvas";
import type { PlayableGameProps } from "./types";

// Juegos con implementación real, por `Game.id`. Los que no estén aquí
// siguen con la simulación de GamePlayer.
export const PLAYABLE_GAMES: Record<
  string,
  ComponentType<PlayableGameProps>
> = {
  asteroids: AsteroidsCanvas,
};
