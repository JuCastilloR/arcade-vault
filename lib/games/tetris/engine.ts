// Motor de Tetris: estado de la partida y actualización.
// Sin dependencias de React: estado, actualización, dibujo y bucle.
import type { PlayableGameProps } from "@/components/games/types";
import {
  BLOCK,
  BOARD_X,
  BOARD_Y,
  COLORS,
  COLS,
  GRID_LINE,
  H,
  LINE_SCORES,
  NEXT_CELLS,
  NEXT_X,
  NEXT_Y,
  ROWS,
  STATS_X,
  W,
} from "./constants";
import { createInput, type TetrisInput } from "./input";
import {
  clearLines,
  collide,
  ghostY,
  merge,
  tryRotate,
  type Piece,
} from "./pieces";
import { createBoard, randomPiece } from "./utils";
export type TetrisCallbacks = Omit<PlayableGameProps, "paused">;
export interface GameState {
  board: number[][];
  current: Piece;
  next: Piece;
  score: number;
  lines: number;
  level: number;
  dropInterval: number; // ms entre pasos de caída automática
  dropAccum: number; // ms acumulados desde el último paso
  over: boolean;
}
export interface TetrisGame {
  state: GameState;
  initGame: () => void;
  /** `dt` en milisegundos. */
  update: (dt: number) => void;
}
const LIVES = 1; // una sola vida: perderla termina la partida
function intervalFor(level: number): number {
  return Math.max(100, 1000 - (level - 1) * 90);
}
/**
 * Crea una instancia del juego. Todo el estado vive en la clausura, no en el módulo.
 * Los callbacks se invocan solo cuando score, vidas o nivel cambian, y
 * `onGameOver` exactamente una vez.
 */
export function createGame(
  input: TetrisInput,
  callbacks: TetrisCallbacks,
): TetrisGame {
  const state: GameState = {
    board: createBoard(),
    current: randomPiece(),
    next: randomPiece(),
    score: 0,
    lines: 0,
    level: 1,
    dropInterval: intervalFor(1),
    dropAccum: 0,
    over: false,
  };
  // Últimos valores notificados (undefined = aún no notificado)
  let notifiedScore: number | undefined;
  let notifiedLives: number | undefined;
  let notifiedLevel: number | undefined;
  let gameOverEmitted = false;
  function sync(): void {
    const lives = state.over ? 0 : LIVES;
    if (state.score !== notifiedScore) {
      notifiedScore = state.score;
      callbacks.onScore(state.score);
    }
    if (lives !== notifiedLives) {
      notifiedLives = lives;
      callbacks.onLives(lives);
    }
    if (state.level !== notifiedLevel) {
      notifiedLevel = state.level;
      callbacks.onLevel(state.level);
    }
    // onLives(0) ya salió arriba: onGameOver va justo después, una sola vez
    if (state.over && !gameOverEmitted) {
      gameOverEmitted = true;
      callbacks.onGameOver(state.score);
    }
  }
  function spawn(): void {
    state.current = state.next;
    state.next = randomPiece();
    if (
      collide(
        state.board,
        state.current.shape,
        state.current.x,
        state.current.y,
      )
    ) {
      state.over = true;
    }
  }
  function lockPiece(): void {
    merge(state.board, state.current);
    const cleared = clearLines(state.board);
    if (cleared > 0) {
      // Los puntos usan el nivel anterior a subir
      state.score += (LINE_SCORES[cleared] || 0) * state.level;
      state.lines += cleared;
      state.level = Math.floor(state.lines / 10) + 1;
      state.dropInterval = intervalFor(state.level);
    }
    spawn();
  }
  function softDrop(): void {
    if (
      !collide(
        state.board,
        state.current.shape,
        state.current.x,
        state.current.y + 1,
      )
    ) {
      state.current.y++;
      state.score += 1;
    } else {
      lockPiece();
    }
  }
  function hardDrop(): void {
    const gy = ghostY(state.board, state.current);
    state.score += (gy - state.current.y) * 2;
    state.current.y = gy;
    lockPiece();
  }
  function initGame(): void {
    state.board = createBoard();
    state.score = 0;
    state.lines = 0;
    state.level = 1;
    state.dropInterval = intervalFor(1);
    state.dropAccum = 0;
    state.over = false;
    gameOverEmitted = false;
    state.next = randomPiece();
    spawn();
    sync();
  }
  function update(dt: number): void {
    // Se vacía la cola siempre, para que nada pulsado durante PAUSA o GAME OVER se acumule
    const actions = input.drain();
    if (state.over) return;
    for (const action of actions) {
      const { board, current } = state;
      switch (action) {
        case "left":
          if (!collide(board, current.shape, current.x - 1, current.y))
            current.x--;
          break;
        case "right":
          if (!collide(board, current.shape, current.x + 1, current.y))
            current.x++;
          break;
        case "rotate":
          tryRotate(board, current);
          break;
        case "down":
          softDrop();
          break;
        case "drop":
          hardDrop();
          break;
      }
      if (state.over) break;
    }
    // Caída automática: el acumulador se reinicia en cada paso y no da puntos
    if (!state.over) {
      state.dropAccum += dt;
      if (state.dropAccum >= state.dropInterval) {
        state.dropAccum = 0;
        const { board, current } = state;
        if (!collide(board, current.shape, current.x, current.y + 1)) {
          current.y++;
        } else {
          lockPiece();
        }
      }
    }
    sync();
  }
  return { state, initGame, update };
}

// ── Dibujo ───────────────────────────────────────────────────────────────────

// Bloque en coordenadas de celda (x, y), con origen de píxeles (ox, oy)
function drawBlock(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  x: number,
  y: number,
  colorIndex: number,
  size: number,
  alpha = 1,
): void {
  if (!colorIndex) return;
  const color = COLORS[colorIndex];
  if (!color) return;
  const px = ox + x * size + 1;
  const py = oy + y * size + 1;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(px, py, size - 2, size - 2);
  ctx.fillStyle = "rgba(255,255,255,0.12)"; // resalte superior
  ctx.fillRect(px, py, size - 2, 4);
  ctx.globalAlpha = 1;
}

function drawGrid(ctx: CanvasRenderingContext2D): void {
  ctx.strokeStyle = GRID_LINE;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(BOARD_X + c * BLOCK, BOARD_Y);
    ctx.lineTo(BOARD_X + c * BLOCK, BOARD_Y + ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(BOARD_X, BOARD_Y + r * BLOCK);
    ctx.lineTo(BOARD_X + COLS * BLOCK, BOARD_Y + r * BLOCK);
    ctx.stroke();
  }
}

function drawNext(ctx: CanvasRenderingContext2D, next: Piece): void {
  const size = BLOCK;
  const box = NEXT_CELLS * size;
  ctx.fillStyle = "#08080f";
  ctx.fillRect(NEXT_X, NEXT_Y, box, box);
  ctx.strokeStyle = GRID_LINE;
  ctx.lineWidth = 1;
  ctx.strokeRect(NEXT_X + 0.5, NEXT_Y + 0.5, box - 1, box - 1);

  const shape = next.shape;
  const offX = Math.floor((NEXT_CELLS - shape[0].length) / 2);
  const offY = Math.floor((NEXT_CELLS - shape.length) / 2);
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      drawBlock(ctx, NEXT_X, NEXT_Y, offX + c, offY + r, shape[r][c], size);
    }
  }

  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.font = "15px monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("NEXT", NEXT_X, NEXT_Y - 12);
}

function drawStats(ctx: CanvasRenderingContext2D, state: GameState): void {
  const rows: [string, string][] = [
    ["SCORE", String(state.score)],
    ["LINES", String(state.lines)],
    ["LEVEL", String(state.level)],
  ];
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  rows.forEach(([label, value], i) => {
    const y = 90 + i * 80;
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.font = "15px monospace";
    ctx.fillText(label, STATS_X, y);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 28px monospace";
    ctx.fillText(value, STATS_X, y + 32);
  });
}

function drawOverlay(
  ctx: CanvasRenderingContext2D,
  title: string,
  sub: string,
): void {
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(BOARD_X, H / 2 - 70, COLS * BLOCK, 120);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 36px monospace";
  ctx.fillText(title, W / 2, H / 2 - 18);
  ctx.font = "18px monospace";
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.fillText(sub, W / 2, H / 2 + 22);
}

function draw(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#08080f";
  ctx.fillRect(BOARD_X, BOARD_Y, COLS * BLOCK, ROWS * BLOCK);
  drawGrid(ctx);

  // Tablero
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      drawBlock(ctx, BOARD_X, BOARD_Y, c, r, state.board[r][c], BLOCK);
    }
  }

  const { current } = state;
  // Fantasma (no se dibuja en GAME OVER: la pieza nueva ya colisiona)
  if (!state.over) {
    const gy = ghostY(state.board, current);
    for (let r = 0; r < current.shape.length; r++) {
      for (let c = 0; c < current.shape[r].length; c++) {
        drawBlock(ctx, BOARD_X, BOARD_Y, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);
      }
    }
  }
  // Pieza actual
  for (let r = 0; r < current.shape.length; r++) {
    for (let c = 0; c < current.shape[r].length; c++) {
      drawBlock(ctx, BOARD_X, BOARD_Y, current.x + c, current.y + r, current.shape[r][c], BLOCK);
    }
  }

  drawNext(ctx, state.next);
  drawStats(ctx, state);

  if (state.over) drawOverlay(ctx, "GAME OVER", `PUNTAJE: ${state.score}`);
}

// ── Bucle y punto de entrada ─────────────────────────────────────────────────

export interface TetrisHandle {
  setPaused: (paused: boolean) => void;
  stop: () => void; // cancela el requestAnimationFrame y quita los listeners
}

export function startTetris(
  canvas: HTMLCanvasElement,
  callbacks: TetrisCallbacks,
): TetrisHandle {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo obtener el contexto 2D del canvas");

  const input = createInput();
  const game = createGame(input, callbacks);
  game.initGame();

  let paused = false;
  let stopped = false;
  let lastTime: number | null = null;
  let rafId = 0;

  function loop(ts: number): void {
    if (stopped) return;
    if (paused) {
      // Congelado: se descarta lo pulsado y el tiempo transcurrido, para que
      // al reanudar no haya acciones acumuladas ni un salto de caída.
      input.drain();
      lastTime = null;
    } else {
      const dt = lastTime === null ? 0 : Math.min(ts - lastTime, 50);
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
