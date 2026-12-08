import { COLS, ROWS } from "./constants";
import { rotateCW } from "./utils";
export type Piece = {
  type: number;
  shape: number[][];
  x: number;
  y: number;
};
const KICKS = [0, -1, 1, -2, 2];
// ¿La forma colisiona con paredes, suelo o bloques fijados en (ox, oy)?
export function collide(
  board: number[][],
  shape: number[][],
  ox: number,
  oy: number,
): boolean {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}
// Gira la pieza en sentido horario con wall kicks; si ninguno cabe, no gira.
// Devuelve true si giró (muta la pieza).
export function tryRotate(board: number[][], piece: Piece): boolean {
  const rotated = rotateCW(piece.shape);
  for (const kick of KICKS) {
    if (!collide(board, rotated, piece.x + kick, piece.y)) {
      piece.shape = rotated;
      piece.x += kick;
      return true;
    }
  }
  return false;
}
// Fusiona la pieza en el tablero (muta el tablero)
export function merge(board: number[][], piece: Piece): void {
  for (let r = 0; r < piece.shape.length; r++) {
    for (let c = 0; c < piece.shape[r].length; c++) {
      if (piece.shape[r][c]) {
        board[piece.y + r][piece.x + c] = piece.shape[r][c];
      }
    }
  }
}
// Borra las filas completas (muta el tablero) y devuelve cuántas borró
export function clearLines(board: number[][]): number {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every((v) => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array<number>(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  return cleared;
}
// Fila donde quedaría la pieza si cayera en vertical hasta chocar
export function ghostY(board: number[][], piece: Piece): number {
  let gy = piece.y;
  while (!collide(board, piece.shape, piece.x, gy + 1)) gy++;
  return gy;
}
