// Who has the keyboard: the engine, or the page around it. The engine (SDL) listens for keys on the window. Platform code
// with the window passed in, so it is unit tested. The mouse is lib/shared/mouse.ts's.

import { isConsoleKey } from "../shared/keys";

type KeyTarget = Pick<Window, "addEventListener" | "removeEventListener">;

/**
 * Keeps key presses from the engine while `held` says the page has the keyboard. It listens on the window as the
 * engine does, so it must be there before the engine starts: the page's own controls have had the key by then, and the
 * engine, which would also take Tab and Enter from them, never gets it. Key ups still reach the engine, so a key held
 * down as a menu opened is let go. The key of the engine's console never gets there at all, so it stays closed. Returns
 * the way to stop.
 */
export function guardKeys(target: KeyTarget, held: () => boolean): () => void {
  const guard = (event: Event) => {
    const { code, key } = event as KeyboardEvent;
    if (held() || isConsoleKey(code, key)) event.stopImmediatePropagation();
  };
  target.addEventListener("keydown", guard);
  target.addEventListener("keypress", guard);
  return () => {
    target.removeEventListener("keydown", guard);
    target.removeEventListener("keypress", guard);
  };
}
