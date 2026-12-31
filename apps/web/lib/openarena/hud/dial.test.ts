import { describe, expect, it } from "vitest";
import { arc, loaded, mark, point, turn } from "./dial";

describe("a gauge", () => {
  it("runs from the lower left over the top to the lower right, and no further", () => {
    expect([0, 0.5, 1, 1.4, -1].map(turn)).toEqual([-135, 0, 135, 135, -135]);
  });

  it("has its middle at 60, 60 and the top at angle 0", () => {
    expect(point(40, 0)).toEqual([60, 20]);
    expect(point(40, 90).map(Math.round)).toEqual([100, 60]);
  });

  it("takes the long way round once it is over two thirds full", () => {
    expect(arc(44, 0.5)).toContain("A44 44 0 0 1 60.00 16.00");
    expect(arc(44, 0.7)).toContain("A44 44 0 1 1");
  });

  it("is marked across its scale", () => {
    expect(mark(0.5, 56, 49)).toBe("M60.00 4.00L60.00 11.00");
  });
});

describe("the shots", () => {
  it("fill it by what the weapon usually has, which is more in Elimination", () => {
    expect(loaded("shotgun", 10, false)).toBe(0.5);
    expect(loaded("shotgun", 250, true)).toBe(0.5);
    expect(loaded("rocket", 90, false)).toBe(1);
  });

  it("are always full for a weapon that never runs out", () => {
    expect(loaded("gauntlet", -1, false)).toBe(1);
  });
});
