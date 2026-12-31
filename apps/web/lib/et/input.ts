// The player's keys and mouse on their way to the game. The page reads both itself: the engine would hear them too, on
// the canvas, so there they are taken before it. What the page has open comes first: its menus, the chat and the admins'
// bar listen on the window as an event comes down, and an event they take never gets here. Platform code with the page's
// objects passed in, so it is unit tested.
import { catchPointerLockRefusals } from "../game/engine/pointerLock";
import { gameKey, JUMP } from "./keys";

/** The game's side of it (session.ts). It may be called at any time, also before the game runs and after it. */
export type Controls = {
  key(number: number, down: boolean): void;
  turn(dx: number, dy: number): void;
  /** The player pressed something themselves, so the page may make a sound from now on. */
  pressed(): void;
};

type Listener = Pick<EventTarget, "addEventListener" | "removeEventListener">;
export type InputPage = {
  window: Listener;
  document: Listener & Pick<Document, "pointerLockElement">;
  canvas: HTMLCanvasElement;
};

export type Input = {
  /** Lets go of everything the player holds down: a menu opened, or the match is over. */
  release(): void;
  stop(): void;
};

const KEY_EVENTS = ["keydown", "keyup", "keypress"] as const;
const MOUSE_EVENTS = ["mousedown", "mouseup", "mousemove", "wheel", "contextmenu"] as const;
/** What the engine would also take for the mouse: a pointer that comes over the canvas would turn the view. */
const OTHER_EVENTS = ["mouseenter", "mouseleave", "touchstart", "touchmove", "touchend", "touchcancel"] as const;

/** The player types into something of the page's. */
function isText(target: EventTarget | null): boolean {
  const at = target as Partial<HTMLElement> | null;
  return at?.isContentEditable === true || /^(?:input|textarea|select)$/i.test(at?.tagName ?? "");
}

/**
 * Gives the game the keyboard and the mouse while `has` says it has them. It must be there before the engine starts, so
 * that its listeners on the canvas come before the engine's own.
 */
export function openInput({ window, document, canvas }: InputPage, game: Controls, has: () => boolean): Input {
  /** What the game was told is down, by the code of its key. */
  const held = new Map<string, number>();
  const locked = () => document.pointerLockElement === canvas;
  catchPointerLockRefusals(canvas);

  const press = (code: string): boolean => {
    const number = gameKey(code);
    if (number === null) return false;
    if (!held.has(code)) {
      held.set(code, number);
      game.key(number, true);
    }
    return true;
  };
  const letGo = (code: string): boolean => {
    const number = held.get(code);
    if (number === undefined) return false;
    held.delete(code);
    game.key(number, false);
    return true;
  };
  const release = () => {
    for (const code of held.keys()) letGo(code);
  };
  const releaseButtons = () => {
    for (const code of held.keys()) if (code.startsWith("Mouse")) letGo(code);
  };

  const onKey = (event: KeyboardEvent) => {
    const { type, code, target } = event;
    if (event.defaultPrevented) return;
    if (type === "keyup") {
      // Whoever has the keyboard now: a key held as they took it is let go.
      if (letGo(code)) event.preventDefault();
      return;
    }
    if (!has() || isText(target)) return;
    // With Command down, macOS tells no page that another key came up, and the rest is the browser's own.
    if (event.metaKey || code.startsWith("Meta")) return release();
    if (type === "keypress" ? gameKey(code) === null : !press(code)) return;
    event.preventDefault();
    if (type === "keydown") game.pressed();
  };

  const onMouse = (event: MouseEvent) => {
    const button = `Mouse${event.button}`;
    if (event.type === "mouseup") return void letGo(button);
    if (!has()) return;
    // No menu of the browser's, no scrolling and no selecting over the game.
    if (event.type !== "mousemove") event.preventDefault();
    if (event.type === "mousedown") {
      game.pressed();
      if (locked()) press(button);
      // The click that takes the mouse is not a shot.
      else void canvas.requestPointerLock?.();
    } else if (!locked()) return;
    else if (event.type === "mousemove") {
      if (event.movementX || event.movementY) game.turn(event.movementX, event.movementY);
    } else if (event.type === "wheel") {
      const { deltaY } = event as WheelEvent;
      const step = deltaY > 0 ? "WheelDown" : "WheelUp";
      if (deltaY && press(step)) letGo(step);
    }
  };

  /** On the canvas, where the engine listens after us: it hears none of this. */
  const shield = (event: Event) => {
    event.stopImmediatePropagation();
    if (event.type.startsWith("key")) onKey(event as KeyboardEvent);
    else onMouse(event as MouseEvent);
  };
  const unheard = (event: Event) => event.stopImmediatePropagation();
  const lockChanged = () => {
    if (!locked()) releaseButtons();
  };

  const added: [Listener, string, (event: never) => void, AddEventListenerOptions?][] = [
    ...[...KEY_EVENTS, ...MOUSE_EVENTS].map((type): (typeof added)[number] => [
      canvas,
      type,
      shield,
      { capture: true, passive: false },
    ]),
    ...OTHER_EVENTS.map((type): (typeof added)[number] => [canvas, type, unheard, { capture: true, passive: true }]),
    // Keys go to whatever has the focus, which is hardly ever the canvas.
    ...KEY_EVENTS.map((type): (typeof added)[number] => [window, type, onKey]),
    [window, "blur", release],
    [document, "pointerlockchange", lockChanged],
  ];
  for (const [target, type, listener, options] of added)
    target.addEventListener(type, listener as EventListener, options);
  return {
    release,
    stop() {
      release();
      for (const [target, type, listener, options] of added)
        target.removeEventListener(type, listener as EventListener, options);
    },
  };
}

const JUMP_KEY = gameKey(JUMP)!;

export type JumpHold = {
  /** A key for the game, on its way through. */
  key(number: number, down: boolean): void;
  /** Whether the player lies wounded, as the game tells it. */
  wounded(on: boolean): void;
};

/**
 * Holds the jump key back while the player lies wounded: the game would send them off to wait for the reinforcements, and
 * a medic may be near. `ask` hears instead that the key is down, or up again. A key already down as they fell is let go.
 */
export function jumpHold(send: (number: number, down: boolean) => void, ask: (down: boolean) => void): JumpHold {
  let lies = false;
  let jumps = false;
  let asks = false;
  const asking = (down: boolean) => {
    if (asks === down) return;
    asks = down;
    ask(down);
  };
  return {
    key(number, down) {
      if (number !== JUMP_KEY) return send(number, down);
      if (down && lies) return asking(true);
      if (!down) asking(false);
      if (down === jumps) return;
      jumps = down;
      send(number, down);
    },
    wounded(on) {
      if (on === lies) return;
      lies = on;
      if (!on) asking(false);
      else if (jumps) {
        jumps = false;
        send(JUMP_KEY, false);
      }
    },
  };
}
