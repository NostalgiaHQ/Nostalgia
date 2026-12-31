// Who has the mouse: the game, which takes it with pointer lock, or the player. Platform code with the document passed in,
// so it is unit tested.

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
