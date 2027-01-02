import { expect, test } from "vitest";
import { isBuildable, isFloor, isOpen, parsePlan } from "./plan.ts";
import { puddlesOf } from "./puddles.ts";
import { MAP_RULES, MATCH, RULE_SETS, rulesOf, TURRET_KINDS, TURRETS } from "./rules.ts";
import { struck } from "./shots.ts";

const at = (x: number, y = 0) => ({ x, y });
const HOME = at(0);

test("a coil's lightning jumps to the nearest in turn, and no further than it can", () => {
  const { jump, jumps } = TURRETS.coil;
  const row = Array.from({ length: jumps + 3 }, (_, i) => at(100 + i * (jump - 10)));
  expect(struck("coil", HOME, row[0]!, row.toReversed(), 400)).toEqual(row.slice(0, jumps + 1));
  const apart = [at(100), at(100 + jump + 1)];
  expect(struck("coil", HOME, apart[0]!, apart, 400)).toEqual([apart[0]]);
});

test("a rail gun hits everyone in its line, before and behind its target", () => {
  const [before, target, behind, beside, far] = [at(50, 5), at(200), at(600, 20), at(300, 60), at(1300)];
  const hit = struck("rail", HOME, target, [before, target, behind, beside, far, at(-50)], 1100);
  expect(new Set(hit)).toEqual(new Set([target, before, behind]));
});

test("a flamethrower burns all in front of it that it reaches", () => {
  const [target, near, side, far] = [at(100), at(150, 80), at(20, 150), at(400)];
  expect(struck("flamer", HOME, target, [target, near, side, far], 250)).toEqual([target, near]);
});

test("the gun hits one, and the cannon those around", () => {
  const herd = [at(100), at(150), at(500)];
  expect(struck("gun", HOME, herd[0]!, herd, 420)).toEqual([herd[0]]);
  expect(struck("cannon", HOME, herd[0]!, herd, 520)).toEqual(herd.slice(0, 2));
});

test("on a map with places turrets stand only there, beside the way, and shots pass between", () => {
  const plan = parsePlan("places", ["########", "#_+_#.##", "#S-PPE##", "########"].join("\n"));
  expect(isBuildable(plan, [2, 1])).toBe(true);
  expect(isFloor(plan, [2, 1])).toBe(false);
  expect(isBuildable(plan, [3, 2])).toBe(false);
  expect(isBuildable(plan, [5, 1])).toBe(false);
  expect([isOpen(plan, [1, 1]), isOpen(plan, [2, 1]), isOpen(plan, [3, 2]), isOpen(plan, [4, 1])]).toEqual([
    true,
    true,
    true,
    false,
  ]);
  expect(puddlesOf(plan, 4, () => 0.5)).toEqual([]);
});

test("maps play by the usual rules unless they have their own", () => {
  expect(rulesOf("td_dust")).toBe(RULE_SETS.usual);
  expect(rulesOf("td_dust").money).toBe(MATCH.money);
  for (const [map, name] of Object.entries(MAP_RULES)) expect(rulesOf(map)).toBe(RULE_SETS[name]);
  for (const { turrets } of Object.values(RULE_SETS)) expect(turrets).toBeLessThanOrEqual(TURRET_KINDS.length);
});
