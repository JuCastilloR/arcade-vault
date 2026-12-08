// Constantes del juego (valores del template 03-tetris)
export const W = 800;
export const H = 600;
export const COLS = 10;
export const ROWS = 20;
export const BLOCK = 30;
export const LINE_SCORES = [0, 100, 300, 500, 800];
export const COLORS: (string | null)[] = [
  null,
  "#4dd0e1", // I
  "#ffd54f", // O
  "#ba68c8", // T
  "#81c784", // S
  "#e57373", // Z
  "#90caf9", // J
  "#ffb74d", // L
  "#9e9e9e", // N (tuerca)
];
export const PIECES: (number[][] | null)[] = [
  null,
  [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ], // I
  [
    [2, 2],
    [2, 2],
  ], // O
  [
    [0, 3, 0],
    [3, 3, 3],
    [0, 0, 0],
  ], // T
  [
    [0, 4, 4],
    [4, 4, 0],
    [0, 0, 0],
  ], // S
  [
    [5, 5, 0],
    [0, 5, 5],
    [0, 0, 0],
  ], // Z
  [
    [6, 0, 0],
    [6, 6, 6],
    [0, 0, 0],
  ], // J
  [
    [0, 0, 7],
    [7, 7, 7],
    [0, 0, 0],
  ], // L
  [
    [8, 8, 8],
    [8, 0, 8],
    [8, 8, 8],
  ], // N
];
// Color de la cuadrícula (--grid-line del template en modo oscuro)
export const GRID_LINE = "#22222e";
// Disposición del canvas lógico 800×600
export const BOARD_X = 250; // tablero 300×600, centrado: x = 250..550
export const BOARD_Y = 0;
export const NEXT_X = 590; // caja NEXT 4×4 celdas (120×120), a la derecha del tablero
export const NEXT_Y = 60; // no alineada con el borde superior del tablero
export const NEXT_CELLS = 4;
export const STATS_X = 40; // columna SCORE / LINES / LEVEL a la izquierda (x ≈ 40..230)
