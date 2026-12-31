// Pointer lock is how the game takes the mouse. The engine asks for it and drops the browser's answer, so a refusal
// (no click yet, the tab in the background, a headless browser) surfaced as an unhandled error. A refusal is
// normal, and the next click on the game asks again, so it is caught here.

type Lockable = Partial<Pick<HTMLCanvasElement, "requestPointerLock">>;

/** Makes `canvas.requestPointerLock()` swallow refusals, for every caller (the engine and our Esc menu). */
export function catchPointerLockRefusals(canvas: Lockable): void {
  // Browsers without pointer lock have nothing to guard.
  if (typeof canvas.requestPointerLock !== "function") return;
  const request = canvas.requestPointerLock.bind(canvas);
  canvas.requestPointerLock = (options?: PointerLockOptions) => {
    const answer: Promise<void> | undefined = request(options);
    // Older browsers answer with nothing.
    answer?.catch(() => {});
    return answer;
  };
}

type Locked = Pick<Document, "pointerLockElement" | "exitPointerLock">;
type Watched = Locked & Pick<Document, "addEventListener" | "removeEventListener">;

/**
 * Frees the mouse for a screen of ours that is clicked, like the Esc menu. Esc frees it on its own, except in full
 * screen where the page keeps Esc (lib/game/fullscreen): there the game still has it as the bar opens.
 */
export function freeMouse(doc: Locked): void {
  if (doc.pointerLockElement) doc.exitPointerLock();
}

export type MouseKeeper = {
  /**
   * Keeps the mouse free while such a screen is open. The browser grants a lock some time after it was asked for, so the
   * game can get the mouse once the screen is there already, and then no click reaches it. Returns the way to stop.
   */
  keepFree(): () => void;
  /** Asks for the mouse for the game, and stops keeping it free even if the screen is still about to go. */
  give(canvas: Pick<HTMLCanvasElement, "requestPointerLock"> | null): void;
};

export function mouseKeeper(doc: Watched): MouseKeeper {
  const free = () => freeMouse(doc);
  const stop = () => doc.removeEventListener("pointerlockchange", free);
  return {
    keepFree() {
      free();
      doc.addEventListener("pointerlockchange", free);
      return stop;
    },
    give(canvas) {
      stop();
      void canvas?.requestPointerLock?.();
    },
  };
}
