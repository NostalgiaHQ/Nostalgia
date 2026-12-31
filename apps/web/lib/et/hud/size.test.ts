import { describe, expect, it } from "vitest";
import { hudScale } from "./size";

describe("how large the HUD draws", () => {
  it("is as the design at the sizes the design has", () => {
    expect(hudScale({ width: 1440, height: 900 })).toBe(1);
    expect(hudScale({ width: 1024, height: 640 })).toBeCloseTo(0.92, 2);
    expect(hudScale({ width: 844, height: 390 })).toBeCloseTo(0.74, 2);
  });

  it("grows with a larger picture, but not without end", () => {
    expect(hudScale({ width: 2560, height: 1600 })).toBeCloseTo(1.78, 2);
    expect(hudScale({ width: 7680, height: 4320 })).toBe(3);
  });

  it("goes by the side that has less room", () => {
    expect(hudScale({ width: 3440, height: 900 })).toBe(1);
    expect(hudScale({ width: 1440, height: 2000 })).toBe(1);
  });

  it("stays readable on a small one, and shrinks step by step", () => {
    expect(hudScale({ width: 300, height: 200 })).toBe(0.74);
    const scales = [420, 500, 600, 640, 700, 800, 900].map((height) => hudScale({ width: 1440, height }));
    expect(scales).toEqual(scales.toSorted((a, b) => a - b));
  });

  it("is itself for a picture that has no size", () => {
    expect(hudScale({ width: 0, height: 0 })).toBe(1);
  });
});
