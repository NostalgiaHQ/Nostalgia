import { CELL, MATCH, puddleCells } from "@nostalgia/protocol/towerDefence";
import { describe, expect, it } from "vitest";
import { boardBox, fitBox, squareAt, wayOf } from "./board";
import { aheadOf, coverage, isWet, lookedAt, middleOf, squareUnder, turretOn, upgradeCost, whyNot } from "./build";
import { readTdLine, type Td, TD_LINES, type TdTurret } from "./feed";

/** "#" wall, "-" floor that stays clear, "." floor to build on; its north-west corner is the map's middle. */
function tdOf(lines: readonly string[], more: Partial<Td> = {}): Td {
  const empty = readTdLine(null, TD_LINES.puddles, "", 0);
  const plan = {
    cols: lines[0]!.length,
    rows: lines.length,
    squares: [...lines.join("")].map((c) => "#-.".indexOf(c)),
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
    const ahead = aheadOf(eye, square, 0);
    expect(ahead).toHaveLength(4);
    for (const { x } of ahead) expect(x).toBeGreaterThan(0);
    expect(aheadOf({ ...eye, x: 200 }, square, 0)).toEqual([]);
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
