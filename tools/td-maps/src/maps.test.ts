import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  BREAK,
  CELL,
  cellsOf,
  corner,
  fieldOf,
  growth,
  isFloor,
  markAt,
  NO_WAY,
  TURRET_KINDS,
  turretCost,
  WAY,
  waveOf,
  widths,
} from "@nostalgia/protocol/towerDefence";
import { BASES, LADDERS } from "./arena.ts";
import { LOOKS, makeMap } from "./build.ts";
import { readDrawing } from "./drawing.ts";
import { type Solid, writeMap } from "./mapFile.ts";
import { pawnRules, RULES_FILE } from "./pawnRules.ts";
import { roofline, Scene } from "./scene.ts";
import { simulate, SKILLS } from "./simulate.ts";
import { box, frame } from "./solids.ts";
import { eyesOf, withoutUnseen } from "./unseen.ts";

const maps = Object.keys(LOOKS);
const planOf = (map: string) => readDrawing(map).plan;

test.each(maps)("%s is as wide everywhere as the owner liked it", (map) => {
  const plan = planOf(map);
  // The ends are narrower: creatures come out of an arch and go to one.
  const ends = [...cellsOf(plan, "S"), ...cellsOf(plan, "E"), ...cellsOf(plan, "-")].map(([c, r]) => r * plan.cols + c);
  widths(plan).forEach((wide, at) => {
    if (!wide || ends.includes(at)) return;
    expect(wide, `at ${at % plan.cols},${Math.floor(at / plan.cols)}`).toBeGreaterThanOrEqual(WAY.narrowest);
    expect(wide, `at ${at % plan.cols},${Math.floor(at / plan.cols)}`).toBeLessThanOrEqual(WAY.widest);
  });
});

test.each(maps)("%s has a way from every start to the exit for creatures of both sizes", (map) => {
  const plan = planOf(map);
  const empty = new Uint8Array(plan.cols * plan.rows);
  for (const size of [1, 2] as const) {
    const field = fieldOf(plan, empty, { size, leaps: false });
    const far = cellsOf(plan, "S").map(([col, row]) => field[row * plan.cols + col] ?? NO_WAY);
    expect(Math.min(...far)).toBeLessThan(BREAK);
  }
});

test.each(maps)("%s carries its plan, its turret bases and a start for each player", (map) => {
  const plan = planOf(map);
  const { entities } = makeMap(map);
  const named = (name: string) => entities.find(({ keys }) => keys.targetname === name);
  const grid = named("td_grid")?.keys ?? {};
  plan.lines.forEach((line, row) => expect(grid[`td_row${String(row).padStart(2, "0")}`]).toBe(line));
  for (const name of Object.keys(BASES)) expect(named(name)?.boxes?.length, name).toBe(2);
  // Wherever a ladder is copied to, its middle as the map has it stays behind its wall, seen from any player.
  for (const [name, way] of Object.entries(LADDERS)) {
    const boxes = (named(name)?.boxes ?? []).filter(({ skin }) => skin !== "ORIGIN");
    way.forEach((d, axis) => {
      if (!d) return;
      const middle = (Math.min(...boxes.map((b) => b.from[axis]!)) + Math.max(...boxes.map((b) => b.to[axis]!))) / 2;
      expect(-d * middle, name).toBeGreaterThan(4096);
    });
  }
  const starts = entities.filter(({ keys }) => String(keys.classname).startsWith("info_player"));
  expect(starts.length).toBeGreaterThanOrEqual(12);
});

test.each(maps)("%s has framed places for Nostalgia's signs, out of everyone's reach", (map) => {
  const { signs } = makeMap(map);
  expect(signs.length).toBeGreaterThanOrEqual(1);
  expect(signs.length).toBeLessThanOrEqual(2);
  for (const { at, width, height } of signs) {
    expect(width).toBe(height * 2);
    expect(at[2] - height / 2).toBeGreaterThan(96);
  }
});

test("a box becomes a brush of six sides, each with its texture", () => {
  const skin = { top: "TOP", bottom: "BOTTOM", side: "SIDE" };
  const text = writeMap([{ keys: { classname: "worldspawn" }, boxes: [{ from: [0, 0, 0], to: [64, 64, 32], skin }] }]);
  expect(text.match(/^\( /gm)).toHaveLength(6);
  expect(text.match(/ SIDE /g)).toHaveLength(4);
  expect(text).toContain("( 64 64 32 ) ( 64 0 32 ) ( 0 0 32 ) TOP");
  expect(() => writeMap([{ keys: {}, boxes: [{ from: [0, 0, 0], to: [0, 64, 32], skin }] }])).toThrow("no inside");
});

test("the plugin's rules are these rules: npm run td-rules writes them", () => {
  expect(readFileSync(RULES_FILE, "utf8")).toBe(pawnRules());
});

test("waves get harder, the tenth is a boss, and every upgrade can be paid for", () => {
  for (let wave = 11; wave <= 100; wave++) {
    expect(waveOf(wave, 1).order).toEqual(waveOf(wave - 10, 1).order);
    expect(growth(wave)).toBeGreaterThan(growth(wave - 1));
  }
  expect(waveOf(100, 1).groups[0]).toMatchObject({ kind: "garg", count: 1 });
  // Counter-Strike holds no more than $16,000.
  for (const kind of TURRET_KINDS) expect(turretCost(kind, 10)).toBeLessThanOrEqual(16_000);
});

test("waves come one by one, in packs and mixed, and every creature of a mixed one comes", () => {
  const round = Array.from({ length: 10 }, (_, i) => waveOf(i + 1, 1));
  expect(round.some(({ together }) => together === 1)).toBe(true);
  expect(round.filter(({ together }) => together > 1).length).toBeGreaterThanOrEqual(5);
  expect(round.filter(({ groups }) => groups.length > 1).length).toBeGreaterThanOrEqual(4);
  for (const { groups, order } of round)
    groups.forEach(({ count }, group) => expect(order.filter((each) => each === group)).toHaveLength(count));
  // Mixed evenly, not one kind after the other.
  expect(waveOf(5, 1).order.slice(0, 4)).toEqual([1, 0, 1, 0]);
});

test("the same match plays the same way again, and experts outlast beginners", () => {
  const plan = planOf("td_dust");
  const beginners = simulate(plan, 1, SKILLS.beginners, 1);
  expect(simulate(plan, 1, SKILLS.beginners, 1)).toEqual(beginners);
  expect(simulate(plan, 1, SKILLS.experts, 1).wave).toBeGreaterThan(beginners.wave);
});

test("the plan's wall openings are for players only", () => {
  const plan = planOf("td_dust");
  const [first] = cellsOf(plan, "w");
  expect(first && markAt(plan, first)).toBe("w");
  const field = fieldOf(plan, new Uint8Array(plan.cols * plan.rows), { size: 1, leaps: true });
  for (const [col, row] of cellsOf(plan, "w")) expect(field[row * plan.cols + col]).toBe(NO_WAY);
});

test("decoration is in pieces beside the walls, with nothing to collide with", () => {
  for (const name of Object.keys(LOOKS)) {
    const { entities } = makeMap(name);
    const pieces = entities.filter(({ keys }) => keys.classname === "func_illusionary" && !keys.zhlt_usemodel);
    expect(pieces.length).toBeGreaterThan(10);
    for (const { keys } of pieces) expect(keys.zhlt_noclip).toBe(1);
    // The walls and the ground alone are few: everything else would cut them up.
    expect(entities[0]!.solids!.length).toBeLessThan(260);
  }
});

test("sides turned away from every player are left out, and so are the edges of a cloth", () => {
  const plan = readDrawing("td_dust").plan;
  const eyes = eyesOf(plan);
  const textures = (solid: Solid) => withoutUnseen(solid, eyes).map(({ texture }) => texture);
  const [left, top] = corner(plan);
  const far = plan.cols * CELL;
  // A block west of the map hides its back; one above everyone's eyes its top, one on the ground its underside.
  const beside = frame([left - 200, top - far / 2, 0], 0);
  const shown = (z: readonly [number, number]) =>
    textures(box(beside, [-50, 50], [-50, 50], z, "STONE")).filter((texture) => texture !== "NULL").length;
  expect(shown([0, 100])).toBe(4);
  expect(shown([400, 500])).toBe(4);
  const sheet = box(frame([left + 400, top - 400, 0], 0), [-50, 50], [-50, 50], [200, 202], "CLOTH");
  expect(textures(sheet).filter((texture) => texture === "CLOTH")).toHaveLength(2);
});

test("the sky comes down between two streets, and never over the floor", () => {
  for (const name of Object.keys(LOOKS)) {
    const drawing = readDrawing(name);
    const scene = new Scene(drawing);
    roofline(scene);
    expect(scene.world.length).toBeGreaterThan(0);
    const [left, top] = corner(drawing.plan);
    for (const solid of scene.world) {
      const points = solid.flatMap((side) => side.points);
      const range = (axis: 0 | 1) => [0, 1].map((i) => Math[i ? "max" : "min"](...points.map((p) => p[axis])));
      const [[x0 = 0, x1 = 0], [y0 = 0, y1 = 0]] = [range(0), range(1)];
      for (let x = x0 + CELL / 2; x < x1; x += CELL)
        for (let y = y0 + CELL / 2; y < y1; y += CELL)
          expect(isFloor(drawing.plan, [Math.floor((x - left) / CELL), Math.floor((top - y) / CELL)])).toBe(false);
    }
  }
});
