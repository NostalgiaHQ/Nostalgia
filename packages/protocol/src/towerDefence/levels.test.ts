import { expect, test } from "vitest";
import { groundAt, heightOf, levelFault, riseOf } from "./levels.ts";
import { CELL, isBuildable, isFloor, parsePlan } from "./plan.ts";

const PLAN = ["########", "#SP//.E#", "########"].join("\n");
const LEVELS = ["44443100", "44431000", "00000000"];
const hill = (levels: readonly string[] = LEVELS) => parsePlan("hill", PLAN, levels.join("\n"));
/** A place on the middle row, `col` squares from the west. */
const at = (col: number) => groundAt(hill(), (col - 4) * CELL, 0);

test("a ramp goes evenly from one level to the next, and is floor where nothing can be built", () => {
  const plan = hill();
  expect(heightOf(plan, [1, 1])).toBe(64);
  expect([1.5, 2.99, 3, 3.5, 4, 4.5, 5, 6.5].map((col) => Math.round(at(col)))).toEqual([64, 64, 64, 48, 32, 16, 0, 0]);
  expect(riseOf(plan, [3, 1])).toEqual([-32, 0]);
  expect(isFloor(plan, [3, 1])).toBe(true);
  expect(isBuildable(plan, [3, 1])).toBe(false);
});

test("a map without levels is flat", () => {
  const flat = parsePlan("flat", PLAN.replaceAll("/", "-"));
  expect(groundAt(flat, 0, 0)).toBe(0);
  expect(levelFault(flat)).toBeUndefined();
});

test("steps without a ramp, ramps too steep and levels that don't fit are found", () => {
  expect(levelFault(hill())).toBeUndefined();
  expect(levelFault(hill(["44443100", "42431000", "00000000"]))).toMatch("no ramp");
  expect(levelFault(hill(["44443100", "99931000", "00000000"]))).toMatch("too steep");
  expect(levelFault(hill(["444"]))).toMatch("don't fit");
  expect(levelFault(parsePlan("hill", PLAN))).toMatch("no levels");
});
