import { CELL, MATCH, puddleCells } from "@nostalgia/protocol/towerDefence";
import { describe, expect, it } from "vitest";
import { boardBox, fitBox, squareAt, wayOf } from "./board";
import {
  aheadOf,
  coverage,
  groundAt,
  isWet,
  lookedAt,
  middleOf,
  mostTurrets,
  onGround,
  squareUnder,
  turretOn,
  upgradeCost,
  whyNot,
} from "./build";
import { readTdLine, type Td, TD_LINES, type TdTurret } from "./feed";

/** "#" wall, "-" floor that stays clear, "." floor to build on, "+" a place beside it, "_" air; its north-west corner is the map's middle. */
function tdOf(lines: readonly string[], more: Partial<Td> = {}): Td {
  const empty = readTdLine(null, TD_LINES.puddles, "", 0);
  const plan = {
    cols: lines[0]!.length,
    rows: lines.length,
    squares: [...lines.join("")].map((c) => "#-.+_".indexOf(c)),
  };
  return { ...empty, phase: "build", corner: { x: 0, y: 0 }, plan, ...more };
}
const HALL = ["############", "#-........-#", "#-........-#", "#-........-#", "#-........-#", "############"];
const gun = (col: number, row: number, level = 1): TdTurret => ({ kind: "gun", level, col, row, mine: true });
const from = (td: Td, col: number, row: number, yaw: number, pitch: number) => ({
  ...middleOf(td, [col, row]),
  z: 64,
  yaw,
  pitch,
});

describe("the square looked at", () => {
  it("is where the look meets the floor, turning with the eye", () => {
    const td = tdOf(HALL);
    expect(squareUnder(td, middleOf(td, [3, 2]))).toEqual([3, 2]);
    // 45 degrees down from 64 units up meets the floor 64 units on.
    const on = Math.floor((1.5 * CELL + 64) / CELL);
    expect(lookedAt(td, from(td, 1, 2, 0, 45))).toEqual([on, 2]);
    expect(lookedAt(td, from(td, 4, 1, -90, 45))).toEqual([4, on]);
  });

  it("is a turret's own where one is in the way, and none at a wall", () => {
    const td = tdOf(HALL, { turrets: [gun(3, 2, 10)] });
    expect(lookedAt(td, from(td, 1, 2, 0, 10))).toEqual([3, 2]);
    expect(lookedAt(tdOf(HALL), from(td, 1, 2, 180, 10))).toBeNull();
  });
});

describe("a map with places for turrets", () => {
  const BRIDGE = ["########", "#_____##", "#_+_+_##", "#_____##", "#----+##", "#-----##", "########"];
  const td = tdOf(BRIDGE, { turrets: [gun(4, 2, 3)] });

  it("has one looked at when the look comes near it, and nothing but air elsewhere", () => {
    // From the bridge, over the drop.
    expect(lookedAt(td, from(td, 2, 5, 90, 20))).toEqual([2, 2]);
    expect(lookedAt(td, from(td, 1, 5, 90, 22))).toEqual([2, 2]);
    expect(lookedAt(td, from(td, 4, 5, 90, 5))).toEqual([4, 2]);
    expect(lookedAt(td, from(td, 2, 5, 0, 70))).toEqual([2, 5]);
  });

  it("has one looked at that is higher than the eye's street, or lower", () => {
    const at = (high: number) => {
      const heights = [...BRIDGE.join("")].map((c) => ("+_".includes(c) ? high : 64));
      const hilly = { ...td, plan: { ...td.plan!, heights, ramps: new Set<number>() } };
      return (pitch: number) => lookedAt(hilly, { ...from(td, 2, 5, 90, pitch), z: 128 });
    };
    // Down past the bridge's edge to an island far below, and level at one above.
    expect(at(0)(30)).toEqual([2, 2]);
    expect(at(128)(0)).toEqual([2, 2]);
  });

  it("builds only there, as many as there are places", () => {
    expect(whyNot(td, [2, 2])).toBeNull();
    expect(whyNot(td, [2, 5])).toBe("Nothing can be built there");
    expect(whyNot(td, [3, 1])).toBe("Nothing can be built there");
    expect(mostTurrets(td)).toBe(3);
    expect(mostTurrets(tdOf(HALL))).toBe(MATCH.maxTurrets);
  });

  it("lets shots pass over the drop, and has no way across it", () => {
    const south = coverage(td, [2, 2], "gun", 1).reduce((least, { y }) => Math.min(least, y), 0);
    expect(south).toBeLessThan(-5 * CELL);
    const ends = { portal: middleOf(td, [1, 5]), crystal: middleOf(td, [5, 5]) };
    expect(wayOf({ ...td, ...ends }).every(([, row]) => row >= 4)).toBe(true);
  });
});

describe("a map that goes up and down", () => {
  // Four squares high, a ramp of two down to the east, and low ground.
  const row = "#..--..#";
  const level = [4, 4, 4, 3, 1, 0, 0, 0];
  const letters = (values: readonly number[]) => String.fromCharCode(...values.map((value) => value + 35));
  const runs = [
    0,
    ...Array.from({ length: 3 }, () => level.flatMap((l, col) => [1, l + (col === 3 || col === 4 ? 36 : 0)])).flat(),
  ];
  const td = readTdLine(tdOf(["########", row, "########"]), TD_LINES.levels, letters(runs), 0);
  const at = (col: number) => groundAt(td, { x: col * CELL, y: -1.5 * CELL });

  it("has its height everywhere, along ramps too", () => {
    expect([1.5, 2.9, 3, 3.5, 4, 4.5, 5, 6.5].map(at).map((z) => Math.round(z))).toEqual([
      64, 64, 64, 48, 32, 16, 0, 0,
    ]);
  });

  it("is looked at where its ground is", () => {
    // From the high ground, 64 over it: level, the look would pass over the low ground.
    const eye = { x: 1.5 * CELL, y: -1.5 * CELL, z: 128, yaw: 0, pitch: 45 };
    expect(lookedAt(td, eye)).toEqual([2, 1]);
    expect(lookedAt(td, { ...eye, pitch: 27 })).toEqual([5, 1]);
  });
});

describe("whether a turret can stand on a square", () => {
  it("says why not, in walls, on clear floor, in puddles and on turrets", () => {
    const puddle = { shape: 0, cell: [6, 2] } as const;
    const td = tdOf(HALL, { turrets: [gun(3, 2)], puddles: [puddle] });
    expect(whyNot(td, [4, 2])).toBeNull();
    expect(whyNot(td, null)).not.toBeNull();
    expect(whyNot(td, [0, 0])).toBe("Nothing can be built there");
    expect(whyNot(td, [1, 2])).toBe("Nothing can be built there");
    expect(whyNot(td, [3, 2])).toBe("Something stands there already");
    for (const [col, row] of puddleCells(puddle)) {
      expect(isWet(td, [col, row])).toBe(true);
      expect(whyNot(td, [col, row])).toBe("Nothing can be built in a puddle");
    }
  });

  it("stops at the most turrets there can be", () => {
    const turrets = Array.from({ length: MATCH.maxTurrets }, () => gun(3, 3));
    expect(whyNot(tdOf(HALL, { turrets }), [4, 2])).toContain(String(MATCH.maxTurrets));
  });

  it("knows the turret there and what its next level costs, until the highest", () => {
    const td = tdOf(HALL, { turrets: [gun(3, 2, 10)] });
    expect(turretOn(td, [3, 2])?.level).toBe(10);
    expect(turretOn(td, [4, 2])).toBeUndefined();
    expect(upgradeCost(gun(3, 2, 10))).toBeNull();
    expect(upgradeCost(gun(3, 2, 2))).toBeGreaterThan(upgradeCost(gun(3, 2, 1))!);
  });
});

describe("the ground a turret reaches", () => {
  it("stays inside the walls", () => {
    const td = tdOf(HALL);
    for (const spot of coverage(td, [5, 2], "gun", 1)) {
      expect(spot.x).toBeGreaterThanOrEqual(CELL);
      expect(spot.x).toBeLessThanOrEqual(11 * CELL);
      expect(-spot.y).toBeGreaterThanOrEqual(CELL);
      expect(-spot.y).toBeLessThanOrEqual(5 * CELL);
    }
  });

  it("is cut off where it goes behind the eye", () => {
    const eye = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
    const square = [
      { x: -100, y: 50 },
      { x: 100, y: 50 },
      { x: 100, y: -50 },
      { x: -100, y: -50 },
    ];
    const td = tdOf(HALL);
    const ahead = aheadOf(eye, onGround(td, square, 0));
    expect(ahead).toHaveLength(4);
    for (const { x } of ahead) expect(x).toBeGreaterThan(0);
    expect(aheadOf({ ...eye, x: 200 }, onGround(td, square, 0))).toEqual([]);
  });
});

describe("the map from above", () => {
  it("shows all the floor with one wall round it, in the middle of its canvas", () => {
    const td = tdOf(["#####", "#####", "##.##", "##.##", "#####"]);
    const box = boardBox(td);
    expect(box).toEqual({ col: 1, row: 1, cols: 3, rows: 4 });
    expect(fitBox(box, 400, 400)).toEqual({ size: 100, left: 50, top: 0 });
    expect(squareAt(box, 400, 400, 200, 150)).toEqual([2, 2]);
    expect(squareAt(box, 400, 400, 20, 150)).toBeNull();
  });

  it("leads the way round turrets", () => {
    const ends = { portal: { x: 1.5 * CELL, y: -2.5 * CELL }, crystal: { x: 10.5 * CELL, y: -2.5 * CELL } };
    const open = wayOf(tdOf(HALL, ends));
    expect(open[0]).toEqual([1, 2]);
    const turrets = [1, 2, 3].map((row) => gun(5, row));
    const round = wayOf(tdOf(HALL, { ...ends, turrets }));
    expect(round).toContainEqual([5, 4]);
    expect(round.length).toBeGreaterThan(open.length - 1);
  });
});
