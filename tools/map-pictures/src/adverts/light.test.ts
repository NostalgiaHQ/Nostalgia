import { describe, expect, it } from "vitest";
import type { Face, Level } from "../level";
import { brighten } from "../raster";
import { wallLight } from "./light";

/** A wall facing east at x 0, 256 wide and 128 high, whose left half has one light and its right half another. */
const lit = (left: number, right: number): Level => {
  const half = (y0: number, offset: number): Face => ({
    points: [
      [0, y0, 0],
      [0, y0, 128],
      [0, y0 + 128, 128],
      [0, y0 + 128, 0],
    ],
    normal: [1, 0, 0],
    texture: "sandwall",
    axes: { s: [0, 1, 0, 0], t: [0, 0, -1, 0] },
    light: { offset, width: 1, height: 1, s0: 0, t0: 0 },
  });
  return {
    faces: [half(0, 0), half(128, 3)],
    lighting: new Uint8Array([left, left, left, right, right, right]),
    entities: [],
  };
};
const frame = { centre: [0, 128, 64] as const, yaw: 0, width: 128, height: 64 };

describe("the light of the wall behind a poster", () => {
  it("is what the game shows, brightened like the walls", () => {
    expect(wallLight(lit(100, 100), frame)).toBe(Math.round(255 * brighten(100 / 255)));
  });

  it("is between the two where a poster hangs half in the shade", () => {
    const [dark, bright] = [wallLight(lit(20, 20), frame)!, wallLight(lit(120, 120), frame)!];
    const both = wallLight(lit(20, 120), frame)!;
    expect(both).toBeGreaterThan(dark);
    expect(both).toBeLessThan(bright);
  });

  it("is never more than full, nor nothing on a black wall", () => {
    expect(wallLight(lit(255, 255), frame)).toBe(255);
    expect(wallLight(lit(0, 0), frame)).toBe(1);
  });

  it("is unknown where there is no wall, or only one facing the other way", () => {
    expect(wallLight(lit(100, 100), { ...frame, centre: [40, 128, 64] })).toBeNull();
    expect(wallLight(lit(100, 100), { ...frame, yaw: 180 })).toBeNull();
  });
});
