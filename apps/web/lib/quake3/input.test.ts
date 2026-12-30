import { describe, expect, it, vi } from "vitest";
import { guardKeys, watchMouse } from "./input";

describe("the keyboard", () => {
  it("reaches the engine only while the game has it, but for keys let go", () => {
    const target = new EventTarget() as unknown as Window;
    let held = true;
    guardKeys(target, () => held);
    const engine = vi.fn();
    for (const type of ["keydown", "keypress", "keyup"]) target.addEventListener(type, engine);
    const press = () => {
      for (const type of ["keydown", "keypress", "keyup"]) target.dispatchEvent(new Event(type));
      const seen = engine.mock.calls.map(([event]) => (event as Event).type);
      engine.mockClear();
      return seen;
    };
    expect(press()).toEqual(["keyup"]);
    held = false;
    expect(press()).toEqual(["keydown", "keypress", "keyup"]);
  });
});

describe("the engine's console", () => {
  it("never opens: its key doesn't reach the engine, whatever the keyboard's layout, also during the game", () => {
    const target = new EventTarget() as unknown as Window;
    guardKeys(target, () => false);
    const engine = vi.fn();
    target.addEventListener("keydown", engine);
    const press = (code: string, key: string) =>
      target.dispatchEvent(Object.assign(new Event("keydown"), { code, key }));
    press("Backquote", "`");
    press("Backquote", "§");
    press("BracketRight", "~");
    expect(engine).not.toHaveBeenCalled();
    press("KeyW", "w");
    expect(engine).toHaveBeenCalledTimes(1);
  });
});

describe("the mouse", () => {
  function page() {
    const doc = Object.assign(new EventTarget(), {
      pointerLockElement: null as Element | null,
      exitPointerLock: () => set(null),
    });
    const set = (element: Element | null) => {
      doc.pointerLockElement = element;
      doc.dispatchEvent(new Event("pointerlockchange"));
    };
    return { doc, take: () => set({} as Element), esc: () => set(null) };
  }

  it("is lost when the player takes it, not when the page or the engine lets it go", () => {
    const { doc, take, esc } = page();
    const lost = vi.fn();
    const stop = watchMouse(doc, lost);
    take();
    doc.exitPointerLock();
    expect(lost).not.toHaveBeenCalled();
    // Let go while the game didn't have it: that says nothing of the next time.
    doc.exitPointerLock();
    take();
    esc();
    expect(lost).toHaveBeenCalledTimes(1);
    stop();
    take();
    esc();
    expect(lost).toHaveBeenCalledTimes(1);
  });
});
