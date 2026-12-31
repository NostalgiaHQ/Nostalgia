import { describe, expect, it } from "vitest";
import { clearOf, cornersOf, onAim } from "./clearOf";

const SIZE = { width: 1440, height: 900 };

describe("signs in the world and the HUD's corners", () => {
  const corners = cornersOf({ mates: 3, lines: 0, asks: false });
  const moved = (left: number, top: number, scale = 1) => clearOf({ left, top }, SIZE, corners, scale);

  it("leaves a place alone that is in the picture's middle or at its edges", () => {
    expect(moved(720, 300)).toEqual({ left: 720, top: 300 });
    expect(moved(72, 450)).toEqual({ left: 72, top: 450 });
    expect(moved(720, 855)).toEqual({ left: 720, top: 855 });
  });

  it("takes a sign out of a corner the shorter way", () => {
    expect(moved(72, 700)).toEqual({ left: 72, top: 595 });
    expect(moved(280, 855)).toEqual({ left: 312, top: 855 });
    expect(moved(1368, 800)).toEqual({ left: 1368, top: 735 });
    expect(moved(1300, 45)).toEqual({ left: 1300, top: 175 });
  });

  it("goes along the corner without a jump", () => {
    const [before, after] = [moved(72, 594), moved(72, 596)];
    expect(Math.hypot(before.left - after.left, before.top - after.top)).toBeLessThan(3);
  });

  it("needs more room for a full fireteam, and less where the HUD draws smaller", () => {
    expect(clearOf({ left: 400, top: 850 }, SIZE, cornersOf({ mates: 5, lines: 0, asks: false }), 1).left).toBe(460);
    expect(moved(400, 850).left).toBe(400);
    const alone = (mates: number | null) =>
      clearOf({ left: 72, top: 800 }, SIZE, cornersOf({ mates, lines: 0, asks: false }), 1).top;
    expect([alone(null), alone(0)]).toEqual([735, 700]);
    expect(moved(250, 880, 0.74)).toEqual({ left: 250, top: 880 });
  });

  it("keeps clear of what is said, and of a question", () => {
    const said = (lines: number, asks: boolean) =>
      clearOf({ left: 72, top: 700 }, SIZE, cornersOf({ mates: 3, lines, asks }), 1).top;
    expect([said(0, false), said(2, false), said(2, true)]).toEqual([595, 537, 447]);
  });

  it("is faint only on the crosshair", () => {
    const faint = (left: number, top: number, scale = 1) => onAim({ left, top }, SIZE, scale);
    expect(faint(740, 470)).toBe(true);
    // Its foot is over the crosshair, or its top is under it.
    expect(faint(720, 430)).toBe(false);
    expect(faint(720, 515)).toBe(false);
    expect(faint(800, 450)).toBe(false);
    expect(faint(770, 450, 0.74)).toBe(false);
  });
});
