import type { ComponentType } from "react";
import { AsteroidsCanvas } from "./asteroids-canvas";
import { TetrisCanvas } from "./tetris-canvas";
import type { PlayableGameProps } from "./types";
export interface PlayableGame {
  component: ComponentType<PlayableGameProps>;
  controls: string; // línea de controles bajo el CRT
  lives?: boolean; // por defecto true; false oculta "Vidas" del HUD
}
// Juegos con implementación real, por `Game.id`. Los que no estén aquí
// siguen con la simulación de GamePlayer.
export const PLAYABLE_GAMES: Record<string, PlayableGame> = {
  asteroids: {
    component: AsteroidsCanvas,
    controls: "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR",
  },
  tetris: {
    component: TetrisCanvas,
    controls: "← → MOVER · ↑ ROTAR · ↓ BAJAR · ESPACIO CAÍDA",
  },
};
