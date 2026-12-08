// Entrada de teclado. El estado vive dentro de cada instancia (sin globales de módulo).
export type TetrisAction = "left" | "right" | "rotate" | "down" | "drop";
export interface TetrisInput {
  /** Devuelve las acciones acumuladas desde la última llamada y vacía la cola. */
  drain: () => TetrisAction[];
  /** Quita el listener de `window`. */
  dispose: () => void;
}
// ←, → y ↓ repiten con la repetición del sistema al mantenerlas pulsadas.
const REPEATING: Record<string, TetrisAction> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowDown: "down",
};
// ↑, X y Espacio actúan solo en la pulsación inicial (mantener Espacio no encadena caídas).
const SINGLE: Record<string, TetrisAction> = {
  ArrowUp: "rotate",
  KeyX: "rotate",
  Space: "drop",
};
function isTextField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
  );
}
export function createInput(): TetrisInput {
  let queue: TetrisAction[] = [];
  const onKeyDown = (e: KeyboardEvent) => {
    // Lo que se escribe en un campo de texto (p. ej. las iniciales del modal)
    // no es del juego: ni se registra ni se bloquea.
    if (isTextField(e.target)) return;
    const repeating = REPEATING[e.code];
    const single = SINGLE[e.code];
    if (!repeating && !single) return;
    e.preventDefault();
    if (repeating) {
      queue.push(repeating);
    } else if (!e.repeat) {
      queue.push(single);
    }
  };
  window.addEventListener("keydown", onKeyDown);
  return {
    drain() {
      const actions = queue;
      queue = [];
      return actions;
    },
    dispose() {
      window.removeEventListener("keydown", onKeyDown);
      queue = [];
    },
  };
}
