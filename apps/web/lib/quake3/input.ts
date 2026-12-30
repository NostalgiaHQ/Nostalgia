// Who has the keyboard and the mouse: the engine, or the page around it. The engine (SDL) listens for keys on the
// window and takes the mouse with pointer lock. Platform code with the window and the document passed in, so it is unit
// tested.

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

type MouseDocument = Pick<
  Document,
  "pointerLockElement" | "exitPointerLock" | "addEventListener" | "removeEventListener"
>;

/**
 * Calls `lost` when the player takes the mouse back from the game: Esc outside full screen, which the browser keeps to
 * itself, or another window. The engine and the page let the mouse go themselves with `exitPointerLock` (for the
 * console, a map that loads, a menu), and that says nothing. Returns the way to stop.
 */
export function watchMouse(doc: MouseDocument, lost: () => void): () => void {
  const exit = doc.exitPointerLock;
  let had = doc.pointerLockElement !== null;
  let given = false;
  doc.exitPointerLock = () => {
    if (doc.pointerLockElement) given = true;
    exit.call(doc);
  };
  const changed = () => {
    const has = doc.pointerLockElement !== null;
    const taken = had && !has && !given;
    had = has;
    given = false;
    if (taken) lost();
  };
  doc.addEventListener("pointerlockchange", changed);
  return () => {
    doc.exitPointerLock = exit;
    doc.removeEventListener("pointerlockchange", changed);
  };
}
