// Motor de Asteroids: estado de la partida y actualización.
// Sin dependencias de React: estado, actualización, dibujo y bucle.
import type { PlayableGameProps } from "@/components/games/types";
import { Asteroid, Bullet, Particle, PowerUp } from "./entities";
import {
  H,
  POINTS,
  POWERUP_DROP_CHANCE,
  POWERUP_DURATION,
  W,
} from "./constants";
import { createInput, type AsteroidsInput } from "./input";
import { Ship } from "./ship";
import { dist, rand } from "./utils";
export type AsteroidsCallbacks = Omit<PlayableGameProps, "paused">;
export type GameStatus = "playing" | "dead" | "gameover";
export interface GameState {
  ship: Ship;
  bullets: Bullet[];
  asteroids: Asteroid[];
  particles: Particle[];
  powerUps: PowerUp[];
  score: number;
  lives: number;
  level: number;
  status: GameStatus;
  deadTimer: number; // s de espera tras morir
  powerUpSpawned: boolean; // uno por nivel
  killsSinceSpawn: number; // destrucciones desde el último power-up
}
export interface AsteroidsGame {
  state: GameState;
  initGame: () => void;
  update: (dt: number) => void;
}
/**
 * Crea una instancia del juego. Todo el estado vive en la clausura, no en el módulo.
 * Los callbacks se invocan solo cuando score, vidas o nivel cambian, y
 * `onGameOver` exactamente una vez.
 */
export function createGame(
  input: AsteroidsInput,
  callbacks: AsteroidsCallbacks,
): AsteroidsGame {
  const state: GameState = {
    ship: new Ship(),
    bullets: [],
    asteroids: [],
    particles: [],
    powerUps: [],
    score: 0,
    lives: 3,
    level: 1,
    status: "playing",
    deadTimer: 0,
    powerUpSpawned: false,
    killsSinceSpawn: 0,
  };
  // Últimos valores notificados (undefined = aún no notificado)
  let notifiedScore: number | undefined;
  let notifiedLives: number | undefined;
  let notifiedLevel: number | undefined;
  let gameOverEmitted = false;
  function sync(): void {
    if (state.score !== notifiedScore) {
      notifiedScore = state.score;
      callbacks.onScore(state.score);
    }
    if (state.lives !== notifiedLives) {
      notifiedLives = state.lives;
      callbacks.onLives(state.lives);
    }
    if (state.level !== notifiedLevel) {
      notifiedLevel = state.level;
      callbacks.onLevel(state.level);
    }
  }
  // Función aparte: evita que TS estreche `status` tras los `return` de update()
  const isGameOver = (): boolean => state.status === "gameover";
  function spawnAsteroids(count: number): void {
    const SAFE_DIST = 130;
    for (let i = 0; i < count; i++) {
      let x: number, y: number;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
      state.asteroids.push(new Asteroid(x, y, 3));
    }
  }
  function initGame(): void {
    state.ship = new Ship();
    state.bullets = [];
    state.asteroids = [];
    state.particles = [];
    state.powerUps = [];
    state.powerUpSpawned = false;
    state.killsSinceSpawn = 0;
    state.score = 0;
    state.lives = 3;
    state.level = 1;
    state.status = "playing";
    spawnAsteroids(4);
    sync();
  }
  function nextLevel(): void {
    state.level++;
    state.bullets = [];
    state.particles = [];
    state.powerUps = [];
    state.powerUpSpawned = false;
    state.killsSinceSpawn = 0;
    state.ship.reset();
    spawnAsteroids(3 + state.level);
  }
  function explode(x: number, y: number, count = 8): void {
    for (let i = 0; i < count; i++) state.particles.push(new Particle(x, y));
  }
  function killShip(): void {
    explode(state.ship.x, state.ship.y, 14);
    state.ship.dead = true;
    state.lives--;
    if (state.lives <= 0) {
      state.status = "gameover";
    } else {
      state.status = "dead";
      state.deadTimer = 2;
    }
  }
  function updateParticles(dt: number): void {
    state.particles.forEach((p) => p.update(dt));
    state.particles = state.particles.filter((p) => !p.dead);
  }
  function update(dt: number): void {
    // Fin de partida: solo se animan las partículas. Reiniciar es cosa de React.
    if (state.status === "gameover") {
      updateParticles(dt);
      return;
    }
    // Esperando reaparecer
    if (state.status === "dead") {
      state.deadTimer -= dt;
      updateParticles(dt);
      state.asteroids.forEach((a) => a.update(dt));
      if (state.deadTimer <= 0) {
        state.status = "playing";
        state.ship.reset();
      }
      return;
    }
    // Disparar
    if (input.pressed("Space")) {
      state.bullets.push(...state.ship.tryShoot());
    }
    state.ship.update(dt, input.keys);
    state.bullets.forEach((b) => b.update(dt));
    state.asteroids.forEach((a) => a.update(dt));
    state.particles.forEach((p) => p.update(dt));
    state.powerUps.forEach((p) => p.update(dt));
    state.bullets = state.bullets.filter((b) => !b.dead);
    state.particles = state.particles.filter((p) => !p.dead);
    state.powerUps = state.powerUps.filter((p) => !p.dead);
    // Nave recoge power-up
    for (const p of state.powerUps) {
      if (!p.dead && dist(state.ship, p) < state.ship.radius + p.radius) {
        p.dead = true;
        state.ship.tripleShot = POWERUP_DURATION;
      }
    }
    // Bala vs asteroide
    const newAsteroids: Asteroid[] = [];
    for (const b of state.bullets) {
      for (const a of state.asteroids) {
        if (!a.dead && !b.dead && dist(b, a) < a.radius) {
          b.dead = true;
          a.dead = true;
          state.score += POINTS[a.size];
          explode(a.x, a.y, a.size * 5);
          newAsteroids.push(...a.split());
          if (!state.powerUpSpawned) {
            state.killsSinceSpawn++;
            const guaranteed = state.killsSinceSpawn >= 5;
            if (guaranteed || Math.random() < POWERUP_DROP_CHANCE) {
              state.powerUps.push(new PowerUp(a.x, a.y));
              state.powerUpSpawned = true;
            }
          }
        }
      }
    }
    state.asteroids = state.asteroids
      .filter((a) => !a.dead)
      .concat(newAsteroids);
    state.bullets = state.bullets.filter((b) => !b.dead);
    // Nave vs asteroide
    if (state.ship.invincible <= 0) {
      for (const a of state.asteroids) {
        if (dist(state.ship, a) < state.ship.radius + a.radius * 0.82) {
          killShip();
          break;
        }
      }
    }
    // Nivel completado
    if (state.asteroids.length === 0) nextLevel();
    sync();
    if (isGameOver() && !gameOverEmitted) {
      gameOverEmitted = true;
      callbacks.onGameOver(state.score);
    }
  }
  initGame();
  return { state, initGame, update };
}
// ── Dibujo ───────────────────────────────────────────────────────────────────
function drawLifeIcon(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1.2;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-6, -5);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-6, 5);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}
function drawHUD(ctx: CanvasRenderingContext2D, state: GameState) {
  ctx.fillStyle = "#fff";
  ctx.font = "15px monospace";
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillText(`SCORE  ${state.score}`, 14, 26);
  ctx.textAlign = "center";
  ctx.fillText(`NIVEL ${state.level}`, W / 2, 26);
  for (let i = 0; i < state.lives; i++) drawLifeIcon(ctx, W - 16 - i * 22, 18);
  if (state.ship.tripleShot > 0) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#0ff";
    ctx.fillText(`3x  ${state.ship.tripleShot.toFixed(1)}s`, 14, 46);
  }
}
function drawOverlay(
  ctx: CanvasRenderingContext2D,
  title: string,
  sub: string,
) {
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fff";
  ctx.font = "bold 46px monospace";
  ctx.fillText(title, W / 2, H / 2 - 18);
  ctx.font = "18px monospace";
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.fillText(sub, W / 2, H / 2 + 22);
}
function draw(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);
  state.particles.forEach((p) => p.draw(ctx));
  state.asteroids.forEach((a) => a.draw(ctx));
  state.powerUps.forEach((p) => p.draw(ctx));
  state.bullets.forEach((b) => b.draw(ctx));
  state.ship.draw(ctx);
  drawHUD(ctx, state);
  if (state.status === "gameover")
    drawOverlay(ctx, "GAME OVER", `PUNTAJE: ${state.score}`);
}
// ── Bucle y punto de entrada ─────────────────────────────────────────────────
export interface AsteroidsHandle {
  setPaused: (paused: boolean) => void;
  stop: () => void; // cancela el requestAnimationFrame y quita los listeners
}
export function startAsteroids(
  canvas: HTMLCanvasElement,
  callbacks: AsteroidsCallbacks,
): AsteroidsHandle {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo obtener el contexto 2D del canvas");
  const input = createInput();
  const game = createGame(input, callbacks);
  let paused = false;
  let stopped = false;
  let lastTime: number | null = null;
  let rafId = 0;
  function loop(ts: number): void {
    if (stopped) return;
    if (paused) {
      // Congelado: se sigue dibujando el último frame y se descarta el tiempo
      // transcurrido para que al reanudar no haya un salto brusco.
      lastTime = null;
    } else {
      const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
      lastTime = ts;
      game.update(dt);
    }
    draw(ctx!, game.state);
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);
  return {
    setPaused(value) {
      paused = value;
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(rafId);
      input.dispose();
    },
  };
}
