// Entrada de teclado. El estado vive dentro de cada instancia (sin globales de módulo).
export interface AsteroidsInput {
  /** Teclas actualmente pulsadas, por `KeyboardEvent.code`. */
  keys: Record<string, boolean>;
  /** true una sola vez por pulsación (no repite al mantener la tecla). */
  pressed: (code: string) => boolean;
  /** Quita los listeners de `window`. */
  dispose: () => void;
}
const GAME_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "Space"]);
function isTextField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
  );
}
export function createInput(): AsteroidsInput {
  const keys: Record<string, boolean> = {};
  const justPressed: Record<string, boolean> = {};
  const onKeyDown = (e: KeyboardEvent) => {
    // Lo que se escribe en un campo de texto (p. ej. las iniciales del modal)
    // no es del juego: ni se registra ni se bloquea.
    if (isTextField(e.target)) return;
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (!keys[e.code]) justPressed[e.code] = true;
    keys[e.code] = true;
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys[e.code] = false;
  };
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  return {
    keys,
    pressed(code) {
      const val = !!justPressed[code];
      justPressed[code] = false;
      return val;
    },
    dispose() {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    },
  };
}
