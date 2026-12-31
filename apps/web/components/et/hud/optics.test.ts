import { describe, expect, it } from "vitest";
import { DEGREE, flatScale, fromMiddle, glassesShape, glassReach, mortarScale, scopeShape, wayTo } from "./optics";

const SIZE = { width: 1440, height: 900 };

describe("the scope", () => {
  it("leaves the time above it free, at every size", () => {
    for (const height of [390, 640, 900, 1600]) {
      const { r } = scopeShape({ width: height * 1.6, height });
      expect(height / 2 - r, String(height)).toBeGreaterThan(33);
      expect(r).toBeGreaterThan(height * 0.35);
    }
  });

  it("fills the arc from its middle", () => {
    expect(fromMiddle(1)).toEqual({ dasharray: "100 200", dashoffset: "0" });
    expect(fromMiddle(0.5)).toEqual({ dasharray: "50 200", dashoffset: "-25" });
    expect(fromMiddle(-1)).toEqual({ dasharray: "0 200", dashoffset: "-50" });
  });
});

describe("the binoculars", () => {
  it("gets dark under the faces only where they reach into the glass", () => {
    expect(glassesShape({ ...SIZE, scale: 1 }, 0).under).toBeNull();
    expect(glassesShape({ ...SIZE, scale: 1 }, 3).under).toBeNull();
    expect(glassesShape({ ...SIZE, scale: 1 }, 5).under).not.toBeNull();
  });

  it("says how far one sees", () => {
    expect(glassReach("binoculars", SIZE)).toBe(360);
    expect(glassReach("scope", SIZE)).toBe(scopeShape(SIZE).r);
    expect([glassReach("mortar", SIZE), glassReach(undefined, SIZE)]).toEqual([null, null]);
  });
});

describe("the mortar's scales", () => {
  it("shows the direction beside the fireteam's faces, in a small window too", () => {
    const wide = { ...SIZE, scale: 1 };
    const small = { width: 1024, height: 640, scale: 0.92 };
    expect(flatScale(wide, 5)).toEqual({ width: 540, height: 88, x: 270, y: 42, half: 250 });
    expect(flatScale(small, 0).half).toBe(250);
    const five = flatScale(small, 5);
    // The fifth face ends at 384 px of the HUD's own.
    expect(small.width / small.scale / 2 - five.x).toBeGreaterThanOrEqual(384);
    expect(five.half).toBeGreaterThan(20 * DEGREE);
  });

  it("goes the shorter way round", () => {
    expect([wayTo(350, 10), wayTo(10, 350), wayTo(0, 180), wayTo(90, 90)]).toEqual([20, -20, -180, 0]);
  });

  it("has a tick for each degree and a number for every tenth but the one in the middle", () => {
    const { ticks } = mortarScale(60, { from: 30, to: 90 }, 250, true);
    expect(ticks.every(({ at }) => Math.abs(at) <= 250)).toBe(true);
    expect(ticks.filter(({ text }) => text).map(({ text }) => text)).toEqual([
      "20",
      "30",
      "40",
      "50",
      "70",
      "80",
      "90",
      "100",
    ]);
    expect(ticks.find(({ at }) => at === 0)?.long).toBe(18);
  });

  it("goes over north: 350 is followed by 0", () => {
    const { ticks, ends } = mortarScale(355, { from: 325, to: 25 }, 250, true);
    const numbers = ticks.filter(({ text }) => text).map(({ text }) => text);
    expect(numbers).toEqual(["320", "330", "340", "10", "20", "30"]);
    expect(ends).toEqual([-30 * DEGREE, 30 * DEGREE]);
    expect(ticks.filter(({ out }) => !out)).toHaveLength(61);
  });

  it("marks what is beyond its reach, on the height's scale too", () => {
    const { ticks, ends } = mortarScale(63, { from: 43, to: 93 }, 132, false);
    expect(ends).toEqual([-120]);
    expect(ticks.filter(({ out }) => out).map(({ at }) => at)).toEqual([-132, -126]);
  });
});
