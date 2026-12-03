// Motor de Asteroids: estado de la partida y actualización.
// Sin dependencias de React. El dibujo y el bucle se añaden en el paso 7.
import type { PlayableGameProps } from "@/components/games/types";
import { Asteroid, Bullet, Particle, PowerUp } from "./entities";
import {
  H,
  POINTS,
  POWERUP_DROP_CHANCE,
  POWERUP_DURATION,
  W,
} from "./constants";
import type { AsteroidsInput } from "./input";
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
