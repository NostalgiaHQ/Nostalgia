import { describe, expect, it } from "vitest";
import { expose } from "./expose";

const frame = (...greys: number[]) => ({
  width: greys.length,
  height: 1,
  color: new Float32Array(greys.flatMap((grey) => [grey, grey, grey])),
  covered: new Uint8Array(greys.length).fill(1),
});

describe("a small picture of a map", () => {
  it("is brightened when the map is dark, and keeps its bright parts below white", () => {
    const { color } = expose(frame(0.15, 0.15, 0.15, 1));
    expect(color[0]).toBeGreaterThan(0.25);
    expect(color[9]).toBeCloseTo(1);
  });

  it("stays as it is when the map is bright enough", () => {
    const bright = frame(0.5, 0.6, 0.7);
    expect(expose(bright)).toBe(bright);
  });

  it("isn't made brighter for the empty space around the map", () => {
    const some = { ...frame(0.5, 0, 0, 0), covered: new Uint8Array([1, 0, 0, 0]) };
    expect(expose(some)).toBe(some);
  });
});
