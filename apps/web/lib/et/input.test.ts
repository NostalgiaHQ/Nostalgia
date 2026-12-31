import { describe, expect, it, vi } from "vitest";
import { type Controls, jumpHold, openInput } from "./input";

const W = 119;
const SPACE = 32;
const MOUSE1 = 178;
const WHEEL = { down: 183, up: 184 };

/** A page with the game on it. */
function open() {
  const window = new EventTarget();
  const listens = vi.spyOn(window, "addEventListener");
  const document = Object.assign(new EventTarget(), { pointerLockElement: null as unknown });
  const requestPointerLock = vi.fn();
  const canvas = Object.assign(new EventTarget(), { requestPointerLock });
  const state = { has: true };
  const told: string[] = [];
  const pressed = vi.fn();
  const game: Controls = {
    key: (number, down) => void told.push(`${down ? "+" : "-"}${number}`),
    turn: (dx, dy) => void told.push(`${dx},${dy}`),
    pressed,
  };
  const input = openInput({ window, document, canvas } as never, game, () => state.has);
  /** What the engine would hear on the canvas: it listens after the page. */
  const engine = vi.fn();
  for (const type of [
    "keydown",
    "keypress",
    "keyup",
    "mousedown",
    "mouseup",
    "mousemove",
    "wheel",
    "mouseenter",
    "touchmove",
  ])
    canvas.addEventListener(type, engine);
  const fire = (target: EventTarget, type: string, data: object = {}) => {
    const event = Object.assign(new Event(type, { cancelable: true }), data);
    target.dispatchEvent(event);
    return event;
  };
  const key = (type: string, code: string, data: object = {}) => fire(window, type, { code, ...data });
  const mouse = (type: string, data: object = {}) => fire(canvas, type, data);
  const lock = (on: boolean) => {
    document.pointerLockElement = on ? canvas : null;
    fire(document, "pointerlockchange");
  };
  const take = () => told.splice(0);
  return { window, listens, requestPointerLock, state, pressed, input, engine, fire, key, mouse, lock, take };
}

describe("the keyboard", () => {
  it("goes to the game once a press, and keeps the browser's own use of the key away", () => {
    const { key, take, pressed } = open();
    expect(key("keydown", "KeyW").defaultPrevented).toBe(true);
    key("keydown", "KeyW", { repeat: true });
    key("keyup", "KeyW");
    expect(take()).toEqual([`+${W}`, `-${W}`]);
    expect(pressed).toHaveBeenCalled();
    // A key the game does nothing with stays the browser's.
    expect(key("keydown", "F5").defaultPrevented).toBe(false);
    expect(take()).toEqual([]);
  });

  it("goes to the page's menus, chat and admin bar first: they listen as an event comes down, the game as it goes up", () => {
    const { listens, window, key, take, fire } = open();
    const ours = listens.mock.calls.filter(([type]) => type.startsWith("key"));
    expect(ours).toHaveLength(3);
    for (const [, , options] of ours) expect(options).toBeUndefined();
    // One that only stopped the browser's own use of the key took it as well.
    const event = Object.assign(new Event("keydown", { cancelable: true }), { code: "KeyW" });
    event.preventDefault();
    window.dispatchEvent(event);
    expect(take()).toEqual([]);
    for (const target of [{ tagName: "INPUT" }, { tagName: "TEXTAREA" }, { isContentEditable: true }]) {
      const typed = Object.assign(new Event("keydown", { cancelable: true }), { code: "KeyW" });
      Object.defineProperty(typed, "target", { value: target });
      fire(window, "keyup", { code: "KeyW" });
      window.dispatchEvent(typed);
      expect(typed.defaultPrevented).toBe(false);
    }
    expect(take()).toEqual([]);
    key("keydown", "KeyW");
    expect(take()).toEqual([`+${W}`]);
  });

  it("lets go of a key even when a menu has the keyboard by then", () => {
    const { key, state, take } = open();
    key("keydown", "KeyW");
    state.has = false;
    key("keydown", "KeyD");
    key("keyup", "KeyW");
    key("keyup", "KeyD");
    expect(take()).toEqual([`+${W}`, `-${W}`]);
  });

  it("lets go of everything when the window loses it, a menu opens, or Command is down", () => {
    const { window, input, fire, key, take } = open();
    const hold = () => {
      key("keydown", "KeyW");
      key("keydown", "Space");
      take();
    };
    const all = [`-${W}`, `-${SPACE}`];
    hold();
    fire(window, "blur");
    expect(take()).toEqual(all);
    hold();
    input.release();
    expect(take()).toEqual(all);
    hold();
    expect(key("keydown", "KeyR", { metaKey: true }).defaultPrevented).toBe(false);
    expect(take()).toEqual(all);
    // A key that is up already is not let go again.
    key("keyup", "KeyW");
    expect(take()).toEqual([]);
  });
});

describe("the mouse", () => {
  it("is taken by a click, which is not a shot", () => {
    const { requestPointerLock, mouse, lock, take } = open();
    mouse("mousedown", { button: 0 });
    mouse("mouseup", { button: 0 });
    mouse("mousemove", { movementX: 5, movementY: 5 });
    expect(requestPointerLock).toHaveBeenCalledTimes(1);
    expect(take()).toEqual([]);
    lock(true);
    mouse("mousedown", { button: 0 });
    mouse("mousemove", { movementX: 5, movementY: -2 });
    mouse("mousemove", { movementX: 0, movementY: 0 });
    mouse("mouseup", { button: 0 });
    expect(take()).toEqual([`+${MOUSE1}`, "5,-2", `-${MOUSE1}`]);
    expect(requestPointerLock).toHaveBeenCalledTimes(1);
  });

  it("changes the weapon by a step of its wheel", () => {
    const { mouse, lock, take } = open();
    lock(true);
    expect(mouse("wheel", { deltaY: 120 }).defaultPrevented).toBe(true);
    mouse("wheel", { deltaY: -3 });
    // To the side only.
    mouse("wheel", { deltaY: 0 });
    expect(take()).toEqual([`+${WHEEL.down}`, `-${WHEEL.down}`, `+${WHEEL.up}`, `-${WHEEL.up}`]);
  });

  it("lets go of its buttons with the pointer, and keeps the keys", () => {
    const { key, mouse, lock, take } = open();
    lock(true);
    key("keydown", "KeyW");
    mouse("mousedown", { button: 0 });
    take();
    lock(false);
    expect(take()).toEqual([`-${MOUSE1}`]);
  });

  it("is the page's while a menu is open", () => {
    const { requestPointerLock, state, mouse, take } = open();
    state.has = false;
    expect(mouse("mousedown", { button: 0 }).defaultPrevented).toBe(false);
    expect(mouse("wheel", { deltaY: 120 }).defaultPrevented).toBe(false);
    expect(requestPointerLock).not.toHaveBeenCalled();
    expect(take()).toEqual([]);
  });
});

describe("the engine", () => {
  it("hears nothing itself: the page tells it, once", () => {
    const { engine, mouse, lock, take } = open();
    lock(true);
    mouse("keydown", { code: "KeyW" });
    mouse("keyup", { code: "KeyW" });
    for (const type of ["mousedown", "mousemove", "mouseup", "wheel"]) mouse(type, { button: 0 });
    expect(take().slice(0, 2)).toEqual([`+${W}`, `-${W}`]);
    // It would turn the view for these.
    for (const type of ["mouseenter", "touchmove"]) mouse(type);
    expect(take()).toEqual([]);
    expect(engine).not.toHaveBeenCalled();
  });

  it("is left alone once the page has stopped", () => {
    const { input, key, mouse, engine, take } = open();
    key("keydown", "KeyW");
    input.stop();
    expect(take()).toEqual([`+${W}`, `-${W}`]);
    key("keydown", "KeyW");
    mouse("mousedown", { button: 0 });
    expect(take()).toEqual([]);
    expect(engine).toHaveBeenCalledTimes(1);
  });
});

describe("the jump key while the player lies wounded", () => {
  function hold() {
    const said: string[] = [];
    const jump = jumpHold(
      (number, down) => said.push(`${down ? "+" : "-"}${number}`),
      (down) => said.push(down ? "asks" : "asks no more"),
    );
    return { jump, take: () => said.splice(0) };
  }

  it("jumps while they stand, and asks while they lie", () => {
    const { jump, take } = hold();
    jump.key(SPACE, true);
    jump.key(SPACE, false);
    expect(take()).toEqual([`+${SPACE}`, `-${SPACE}`]);
    jump.wounded(true);
    jump.key(W, true);
    jump.key(SPACE, true);
    jump.key(SPACE, false);
    expect(take()).toEqual([`+${W}`, "asks", "asks no more"]);
  });

  it("is let go when they fall in a jump, so the game doesn't take it for a wish to give up", () => {
    const { jump, take } = hold();
    jump.key(SPACE, true);
    jump.wounded(true);
    jump.wounded(true);
    jump.key(SPACE, false);
    expect(take()).toEqual([`+${SPACE}`, `-${SPACE}`]);
  });

  it("asks no more once a medic was there, and jumps at the next press", () => {
    const { jump, take } = hold();
    jump.wounded(true);
    jump.key(SPACE, true);
    jump.wounded(false);
    jump.key(SPACE, false);
    jump.key(SPACE, true);
    expect(take()).toEqual(["asks", "asks no more", `+${SPACE}`]);
  });
});
