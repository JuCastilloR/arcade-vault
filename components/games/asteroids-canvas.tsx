"use client";

import { useEffect, useRef } from "react";
import {
  startAsteroids,
  type AsteroidsHandle,
} from "@/lib/games/asteroids/engine";
import { H, W } from "@/lib/games/asteroids/constants";
import type { PlayableGameProps } from "./types";

export function AsteroidsCanvas({
  paused,
  onScore,
  onLives,
  onLevel,
  onGameOver,
}: PlayableGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<AsteroidsHandle | null>(null);

  // Los callbacks viajan en refs para no recrear el motor en cada render.
  const callbacksRef = useRef({ onScore, onLives, onLevel, onGameOver });
  useEffect(() => {
    callbacksRef.current = { onScore, onLives, onLevel, onGameOver };
  });

  // Un solo motor por montaje; el cleanup siempre llama a stop().
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handle = startAsteroids(canvas, {
      onScore: (v) => callbacksRef.current.onScore(v),
      onLives: (v) => callbacksRef.current.onLives(v),
      onLevel: (v) => callbacksRef.current.onLevel(v),
      onGameOver: (v) => callbacksRef.current.onGameOver(v),
    });
    handleRef.current = handle;
    return () => {
      handle.stop();
      handleRef.current = null;
    };
  }, []);

  // Propaga la pausa. Se declara después del efecto del motor, por lo que en el
  // montaje corre con el handle ya creado.
  useEffect(() => {
    handleRef.current?.setPaused(paused);
  }, [paused]);

  return (
    <canvas
      ref={canvasRef}
      className="game-canvas"
      width={W}
      height={H}
      aria-label="Asteroids"
    />
  );
}
