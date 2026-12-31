import { describe, expect, it, vi } from "vitest";
import { watchMouse } from "./mouse";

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
