import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, test } from "vitest";
import {
  BREAK,
  CELL,
  cellsOf,
  centreOf,
  CREATURE_KINDS,
  CREATURE_LOOKS,
  type CreatureKind,
  CREATURES,
  corner,
  CRYSTAL_LIGHT,
  CRYSTAL_LOOKS,
  CRYSTAL_STAGES,
  type CrystalLook,
  crystalLook,
  crystalName,
  fieldOf,
  growth,
  heightOf,
  HIGH,
  isBossWave,
  isBuildable,
  isFloor,
  markAt,
  MATCH,
  NO_WAY,
  parsePlan,
  PLAN_MOST,
  puddleCells,
  PUDDLES,
  puddlesOf,
  ROUND_WAVES,
  TURRET_KINDS,
  turretCost,
  WAY,
  waveOf,
  widths,
} from "@nostalgia/protocol/towerDefence";
import { BASES, LADDERS, puddleName } from "./arena.ts";
import { LOOKS, makeMap } from "./build.ts";
import { readDrawing, stretches, yardBacks, yardsOf } from "./drawing.ts";
import { type Box, type Point, type Solid, writeMap } from "./mapFile.ts";
import { pawnRules, RULES_FILE } from "./pawnRules.ts";
import { palmTree } from "./kit.ts";
import { pathway } from "./pathway.ts";
import { inTheWay, roomOf } from "./room.ts";
import { roofline, Scene, signBoard } from "./scene.ts";
import { chance, simulate, SKILLS } from "./simulate.ts";
import { box, frame, onWall } from "./solids.ts";
import { eyesOf, withoutUnseen } from "./unseen.ts";

const maps = Object.keys(LOOKS);
const planOf = (map: string) => readDrawing(map).plan;
/** Maps where turrets have places of their own beside the way, which hang in the open: no houses, no yards, no puddles. */
const open = maps.filter((map) => planOf(map).places);
const streets = maps.filter((map) => !open.includes(map));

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
  // The game calls a side full when it has as many players as starts, and everyone is a Counter-Terrorist.
  expect(entities.filter(({ keys }) => keys.classname === "info_player_start").length).toBeGreaterThanOrEqual(16);
});

/** The way the first side a line meets faces, as the game's own trace finds it; null if it meets none of the boxes. */
function faced(boxes: readonly Box[], from: readonly number[], to: readonly number[]): number[] | null {
  let first = 1;
  let face: number[] | null = null;
  for (const box of boxes) {
    let [enters, leaves, way] = [-1, 1, [0, 0, 0]];
    for (const axis of [0, 1, 2]) {
      const step = to[axis]! - from[axis]!;
      const [near, far] = step > 0 ? [box.from[axis]!, box.to[axis]!] : [box.to[axis]!, box.from[axis]!];
      if (!step) {
        if (from[axis]! < box.from[axis]! || from[axis]! > box.to[axis]!) leaves = -1;
        continue;
      }
      if ((near - from[axis]!) / step > enters) {
        enters = (near - from[axis]!) / step;
        way = [0, 1, 2].map((each) => (each === axis ? -Math.sign(step) : 0));
      }
      leaves = Math.min(leaves, (far - from[axis]!) / step);
    }
    if (enters >= 0 && enters < leaves && enters < first) [first, face] = [enters, way];
  }
  return face;
}

test.each(maps)("%s has ladders that carry whoever touches them, on any square a turret can stand on", (map) => {
  const plan = planOf(map);
  const { entities } = makeMap(map);
  // A player's half width and half height.
  const [WIDE, TALL] = [16, 36];
  for (const [name, [dx, dy]] of Object.entries(LADDERS)) {
    const made = entities.find(({ keys }) => keys.targetname === name)?.boxes ?? [];
    const origin = made.find(({ skin }) => skin === "ORIGIN")!;
    const around = [0, 1, 2].map((axis) => (origin.from[axis]! + origin.to[axis]!) / 2);
    const local = (point: readonly number[]) => point.map((v, axis) => v - around[axis]!) as unknown as Point;
    const boxes = made
      .filter((box) => box !== origin)
      .map((box): Box => ({ ...box, from: local(box.from), to: local(box.to) }));
    const middle = [0, 1, 2].map(
      (axis) => (Math.min(...boxes.map(({ from }) => from[axis]!)) + Math.max(...boxes.map(({ to }) => to[axis]!))) / 2,
    );
    for (const cell of [...cellsOf(plan, "."), ...cellsOf(plan, "P")]) {
      const at = [...centreOf(plan, cell), heightOf(plan, cell)];
      // The plate is out of everyone's way: nothing of it is over the map.
      const plate = boxes[1]!;
      const [near, edge] = dx ? [0, (plan.cols * CELL) / 2] : [1, (plan.rows * CELL) / 2];
      const front = at[near]! + ((dx || dy) > 0 ? plate.to[near]! : plate.from[near]!);
      expect(-(dx || dy) * front, `${name} at ${cell.join()}`).toBeGreaterThan(edge + WIDE);
      for (const across of [-(WIDE + 15), -WIDE - 1, 0, WIDE + 1, WIDE + 15])
        for (const feet of [0, 30, 61, 95]) {
          const out = CELL / 2 + WIDE + 2;
          const player = [dx * out + Math.abs(dy) * across, dy * out + Math.abs(dx) * across, feet + TALL];
          const seen = faced(
            boxes,
            player,
            middle.map((v, axis) => v - at[axis]!),
          );
          const where = `${name} at ${cell.join()}, ${across} beside, ${feet} up`;
          // From beside the rungs their side will do, as on the game's own ladders; never their top, and never nothing.
          const side = Math.abs(across) > WIDE && seen !== null && seen[2] === 0;
          expect(side ? "its side" : String(seen), where).toBe(side ? "its side" : String([dx, dy, 0]));
        }
    }
  }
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

test("waves get harder, every tenth is a boss, the last brings two, and every upgrade can be paid for", () => {
  for (let wave = ROUND_WAVES + 1; wave < MATCH.waves; wave++)
    expect(waveOf(wave, 1).order).toEqual(waveOf(wave - ROUND_WAVES, 1).order);
  for (let wave = 2; wave <= MATCH.waves; wave++) {
    expect(growth(wave)).toBeGreaterThan(growth(wave - 1));
  }
  // Each ten waves end with a boss of their own, and nothing else brings one.
  for (let wave = 1; wave <= MATCH.waves; wave++) expect(isBossWave(wave), `wave ${wave}`).toBe(wave % 10 === 0);
  const bossOf = (wave: number) => waveOf(wave, 1).groups[0];
  expect([10, 20, 30].map((wave) => bossOf(wave)?.kind)).toEqual(["garg", "gonarch", "loader"]);
  const last = waveOf(MATCH.waves, 1);
  expect(last.groups[0]).toMatchObject({ kind: "garg", count: 2 });
  // Side by side, before everyone else.
  expect(last.together).toBe(2);
  expect(last.order.slice(0, 3)).toEqual([0, 0, 1]);
  // Counter-Strike holds no more than $16,000.
  for (const kind of TURRET_KINDS) expect(turretCost(kind, 10)).toBeLessThanOrEqual(16_000);
});

test("waves come one by one, in packs and mixed, and every creature of a mixed one comes", () => {
  const round = Array.from({ length: ROUND_WAVES }, (_, i) => waveOf(i + 1, 1));
  // Every kind of creature has its turn.
  expect(new Set(round.flatMap(({ groups }) => groups.map(({ kind }) => kind))).size).toBe(CREATURE_KINDS.length);
  expect(round.some(({ together }) => together === 1)).toBe(true);
  expect(round.filter(({ together }) => together > 1).length).toBeGreaterThanOrEqual(5);
  expect(round.filter(({ groups }) => groups.length > 1).length).toBeGreaterThanOrEqual(4);
  for (const { groups, order } of round)
    groups.forEach(({ count }, group) => expect(order.filter((each) => each === group)).toHaveLength(count));
  // Mixed evenly, not one kind after the other.
  expect(waveOf(5, 1).order.slice(0, 4)).toEqual([1, 0, 1, 0]);
});

test("some fly in every ten waves, over whatever stands on the way, and never with a power for those who walk", () => {
  const flies = (kind: CreatureKind) => CREATURES[kind].flies === 1;
  for (let from = 1; from < MATCH.waves; from += 10) {
    const ten = Array.from({ length: 10 }, (_, i) => waveOf(from + i, 1).groups).flat();
    expect(
      ten.some(({ kind }) => flies(kind)),
      `waves from ${from}`,
    ).toBe(true);
    expect(ten.filter(({ kind, powers }) => flies(kind) && powers)).toEqual([]);
  }
  for (const kind of CREATURE_KINDS) expect((CREATURE_LOOKS[kind].hover ?? 0) > 0, kind).toBe(flies(kind));
  const plan = planOf("td_dust");
  const walker = { size: 1, leaps: false, flies: true } as const;
  const full = new Uint8Array(plan.cols * plan.rows).fill(HIGH);
  expect(fieldOf(plan, full, walker)).toEqual(fieldOf(plan, new Uint8Array(plan.cols * plan.rows), walker));
});

// "{ 90.0, 0.0, ... }" doesn't go on with 0.0: Pawn counts on by the difference of the last two, which sent creatures into
// the sky and turned others the wrong way.
test("no list of a plugin ends in ... after two values", () => {
  const folder = dirname(RULES_FILE);
  for (const file of readdirSync(folder).filter((name) => /\.(sma|inc)$/.test(name)))
    expect(readFileSync(join(folder, file), "utf8"), file).not.toMatch(/\{[^{}]*,[^{},]*,\s*\.\.\.\s*\}/);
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
    // The walls and the ground alone are few: everything else would cut them up. Indoors every room has a ceiling too.
    const indoors = !entities[0]!.solids!.some((solid) => solid.every(({ texture }) => texture === "SKY"));
    expect(entities[0]!.solids!.length).toBeLessThan(indoors ? 300 : 260);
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
  for (const name of streets) {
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

test.each(maps)("nothing on %s reaches into anything else, or into a wall", (map) => {
  const { things, entities } = makeMap(map);
  expect(things.length).toBeGreaterThan(40);
  things.forEach((thing, i) => expect(inTheWay(thing.rooms, things.slice(i + 1)), thing.name).toBeUndefined());
  const walls = entities[0]!
    .solids!.filter((solid) => solid.every(({ texture }) => !/^(CLIP|HINT|SKIP)$/.test(texture)))
    .map(roomOf)
    .filter(({ high }) => high[2] > 0);
  for (const { name, rooms } of things)
    expect(inTheWay(rooms, [{ name: "a wall", rooms: walls }]), name).toBeUndefined();
});

test("a thing that doesn't fit is left out, and one the map needs stops the build", () => {
  const scene = new Scene(readDrawing("td_dust"));
  const post = (at: number) => [box(frame([at, 0, 0], 0), [-8, 8], [-8, 8], [0, 64], "STONE")];
  expect(scene.put("a post", post(0))).toBe(true);
  expect(scene.put("another", post(10))).toBe(false);
  expect(scene.put("a neighbour", post(16))).toBe(true);
  expect(scene.detail).toHaveLength(2);
  expect(() => scene.must("a stall", post(4))).toThrow("no room for a stall");
});

test("a palm's trunk is one: each ring starts where the one below ends", () => {
  for (const tall of ["low", "high"] as const) {
    const scene = new Scene(readDrawing("td_dust"));
    palmTree(scene, [0, 0, 0], tall, 0);
    const trunk = scene.entities[0]!.solids!.filter((solid) =>
      solid.some(({ texture }) => texture === "WoodCrateLidSm"),
    );
    expect(trunk.length).toBeGreaterThan(2);
    const ring = (solid: Solid, high: boolean) => {
      const room = roomOf(solid);
      const level = (high ? room.high : room.low)[2];
      const points = solid.flatMap(({ corners }) => corners).filter(([, , z]) => Math.abs(z - level) < 0.01);
      return [...new Set(points.map((point) => point.map((value) => value.toFixed(2)).join(" ")))].toSorted();
    };
    for (let i = 1; i < trunk.length; i++) expect(ring(trunk[i]!, false)).toEqual(ring(trunk[i - 1]!, true));
  }
});

test.each(maps)("every yard of %s has a wall on each side that isn't the way", (map) => {
  const drawing = readDrawing(map);
  const around = yardsOf(drawing).flatMap(({ sides }) => sides);
  const walls = [...stretches(drawing, /[1-9w]/, /,/), ...yardBacks(drawing, "4")];
  const sides = (list: readonly { cells: unknown[] }[]) => list.reduce((sum, { cells }) => sum + cells.length, 0);
  const yard = ([col, row]: readonly [number, number]) => drawing.lines[row]?.[col] === ",";
  let edges = 0;
  drawing.lines.forEach((line, row) =>
    [...line].forEach((mark, col) => {
      if (mark !== ",") return;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const)
        if (!yard([col + dx, row + dy])) edges++;
    }),
  );
  expect(sides(around) + sides(walls)).toBe(edges);
});

test("a yard seen from two streets is one yard, furnished from its longest side", () => {
  const yards = yardsOf(readDrawing("td_dust"));
  const corner = yards.find(({ sides }) => sides.length === 2);
  expect(corner?.sides[0]!.cells.length).toBeGreaterThan(corner!.sides[1]!.cells.length);
  expect(new Set(yards.flatMap(({ cells }) => cells.map(String))).size).toBe(
    yards.reduce((sum, { cells }) => sum + cells.length, 0),
  );
});

test("a sign needs a wall behind all of it, not a way through", () => {
  const scene = new Scene(readDrawing("td_dust"));
  const [west, north] = corner(scene.drawing.plan);
  const wall = onWall([west, north - 15 * CELL, 0], 270);
  // The opening players climb through is in columns 16 to 18, a house five tall in 12 to 15.
  expect(() => signBoard(scene, wall, 270, 17.5 * CELL, 154, [192, 96], "WOOD")).toThrow('"w" behind it');
  expect(() => signBoard(scene, wall, 270, 14 * CELL, 340, [192, 96], "WOOD")).toThrow("behind it");
  signBoard(scene, wall, 270, 14 * CELL, 210, [192, 96], "WOOD");
  expect(scene.signs).toHaveLength(1);
});

test("a path covers its streets once, curves and all", () => {
  const lines = Array.from({ length: 12 }, () => ".".repeat(12));
  const drawing = { plan: { name: "bend", cols: 12, rows: 12, lines }, lines };
  const road = { t: "ROAD", size: 256, scale: 1 };
  const route = [
    [0, 4],
    [8, 4],
    [8, 12],
  ] as const;
  const { solids, covers } = pathway(drawing, { route, street: 8, road }, "SAND");
  const area = (solid: Solid) => {
    const top = [
      ...new Map(
        solid
          .flatMap(({ corners }) => corners)
          .filter(([, , z]) => z === 0)
          .map(([x, y]) => [`${x.toFixed(3)} ${y.toFixed(3)}`, [x, y] as const]),
      ).values(),
    ];
    const [mx, my] = [0, 1].map((k) => top.reduce((sum, point) => sum + point[k]!, 0) / top.length) as [number, number];
    top.sort((a, b) => Math.atan2(a[1] - my, a[0] - mx) - Math.atan2(b[1] - my, b[0] - mx));
    return (
      Math.abs(
        top.reduce((sum, [x, y], i) => sum + x * top[(i + 1) % top.length]![1] - y * top[(i + 1) % top.length]![0], 0),
      ) / 2
    );
  };
  const taken = drawing.lines.flatMap((line, row) => [...line].map((_, col) => covers([col, row]))).filter(Boolean);
  expect(taken).toHaveLength(12 * 8 + 8 * 4);
  expect(solids.reduce((sum, solid) => sum + area(solid), 0)).toBeCloseTo(taken.length * CELL * CELL, -1);
  expect(() => pathway(drawing, { route: [route[0], [8, 6]], street: 8, road }, "SAND")).toThrow("straight");
});

test.each(streets)("puddles on %s take places for turrets only, apart from each other and from what matters", (map) => {
  const plan = planOf(map);
  const { entities } = makeMap(map);
  for (const shape of [0, 1, 2]) expect(entities.some(({ keys }) => keys.targetname === puddleName(shape))).toBe(true);
  const layouts = Array.from({ length: 20 }, (_, seed) => puddlesOf(plan, PUDDLES.usual, chance(seed)));
  expect(new Set(layouts.map((layout) => JSON.stringify(layout))).size).toBe(20);
  const near = (a: readonly number[], b: readonly number[]) =>
    Math.max(Math.abs(a[0]! - b[0]!), Math.abs(a[1]! - b[1]!));
  const matter = [..."SEPw"].flatMap((mark) => cellsOf(plan, mark));
  for (const layout of layouts) {
    expect(layout).toHaveLength(PUDDLES.usual);
    const lakes = layout.map(puddleCells);
    for (const cell of lakes.flat()) {
      expect(isBuildable(plan, cell)).toBe(true);
      expect(Math.min(...matter.map((other) => near(cell, other)))).toBeGreaterThan(PUDDLES.clear);
    }
    lakes.forEach((one, i) =>
      lakes.slice(i + 1).forEach((other) => {
        expect(Math.min(...one.flatMap((a) => other.map((b) => near(a, b))))).toBeGreaterThan(PUDDLES.apart);
      }),
    );
  }
  expect(puddlesOf(plan, 0, chance(1))).toEqual([]);
  expect(puddlesOf(plan, 99, chance(1)).length).toBeLessThanOrEqual(PUDDLES.most);
});

test.each(open)("%s has 24 places for turrets, out of the creatures' reach and near enough to build on", (map) => {
  const plan = planOf(map);
  const places = cellsOf(plan, "+");
  expect(places).toHaveLength(24);
  expect(puddlesOf(plan, PUDDLES.usual, chance(1))).toEqual([]);
  const floor = plan.lines.flatMap((line, row) =>
    [...line].flatMap((_, col) => (isFloor(plan, [col, row]) ? [[col, row] as const] : [])),
  );
  for (const place of places) {
    const [x, y] = centreOf(plan, place);
    // From the middle of the nearest square: too far to bite, and well within a builder's reach (PLACE_REACH).
    const near = Math.min(...floor.map((cell) => Math.hypot(centreOf(plan, cell)[0] - x, centreOf(plan, cell)[1] - y)));
    expect(near, place.join()).toBeGreaterThan(2 * CELL);
    expect(near, place.join()).toBeLessThan(3.5 * CELL);
    expect(markAt(plan, place)).toBe("+");
  }
});

test.each(open)(
  "%s brings the turrets the game has no models of, and a way between its streets for players only",
  (map) => {
    const { entities } = makeMap(map);
    const named = (name: string) => entities.filter(({ keys }) => keys.targetname === name);
    for (const piece of ["td_coil", "td_rail", "td_flamer"]) {
      const [made, ...more] = named(piece);
      expect(more, piece).toHaveLength(0);
      const [origin, ...parts] = made!.solids!.map(roomOf);
      expect(made!.solids![0]!.every(({ texture }) => texture === "ORIGIN")).toBe(true);
      // It stands on its origin, and what shoots looks east.
      const foot = (origin!.low[2] + origin!.high[2]) / 2;
      expect(Math.min(...parts.map(({ low }) => low[2]))).toBe(foot);
    }
    const gates = entities.filter(({ keys }) => keys.classname === "trigger_teleport");
    expect(gates).toHaveLength(2);
    for (const { keys } of gates) {
      expect(keys.spawnflags).toBeUndefined();
      const [x, y, z] = String(named(String(keys.target))[0]!.keys.origin)
        .split(" ")
        .map(Number) as [number, number, number];
      const plan = planOf(map);
      const [west, north] = corner(plan);
      const cell = [Math.floor((x - west) / CELL), Math.floor((north - y) / CELL)] as const;
      expect(markAt(plan, cell)).toBe(".");
      expect(z - heightOf(plan, cell)).toBeGreaterThan(0);
    }
  },
);

test("maps whose rules have only the game's own turrets carry no others", () => {
  for (const map of streets)
    expect(
      makeMap(map).entities.some(({ keys }) => keys.targetname === "td_coil"),
      map,
    ).toBe(false);
});

test.each([...open, "td_siauliai"])("%s, all of it in sight at once, has few things for the server to send", (map) => {
  const sent = makeMap(map).entities.filter(({ keys }) =>
    /^(func_(ill|rot|conv)|cycler|env_sprite)/.test(String(keys.classname)),
  );
  expect(sent.length).toBeLessThan(70);
});

test("nothing of the boulevard but the lamps' arms hangs over ground that turrets stand on", () => {
  const { plan } = readDrawing("td_siauliai");
  const [west, north] = corner(plan);
  const { things } = makeMap("td_siauliai");
  for (const { name, rooms } of things.filter((thing) => thing.name !== "a lamp"))
    for (const { low, high } of rooms) {
      const cells = [low[0], high[0]].flatMap((x) =>
        [low[1], high[1]].map((y) => [Math.floor((x - west) / CELL), Math.floor((north - y) / CELL)] as const),
      );
      for (const cell of cells) expect(isBuildable(plan, cell), `${name} at ${cell.join()}`).toBe(false);
    }
});

test("the crystal looks worse the fewer lives are left", () => {
  expect([20, 17, 16, 12, 11, 6, 5, 1, 0, -3].map(crystalLook)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  expect(CRYSTAL_LIGHT.levels).toHaveLength(CRYSTAL_LOOKS.length);
  expect(CRYSTAL_STAGES).toHaveLength(CRYSTAL_LOOKS.length - 1);
});

test.each(maps)("%s has every look of the crystal at one place, and shows the whole one", (map) => {
  const { entities } = makeMap(map);
  const pieces = (look: CrystalLook) => entities.filter(({ keys }) => keys.targetname === crystalName(look));
  const middle = (look: CrystalLook) => pieces(look).find(({ keys }) => keys.classname === "func_rotating")!.boxes![0];
  for (const look of CRYSTAL_LOOKS) {
    expect(pieces(look).length, `look ${look}`).toBe(2);
    expect(middle(look)).toEqual(middle(0));
    for (const { keys } of pieces(look)) expect(keys.renderamt).toBe(look ? 0 : 225);
  }
  expect(entities.filter(({ keys }) => keys.style === CRYSTAL_LIGHT.style)).toHaveLength(2);
});

test("a plan larger than the plugin keeps is refused", () => {
  const plan = (cols: number, rows: number) =>
    Array.from({ length: rows }, (_, row) => (row === 1 ? `#SPE${"#".repeat(cols - 4)}` : "#".repeat(cols))).join("\n");
  expect(parsePlan("long", plan(PLAN_MOST.cols, 3)).cols).toBe(PLAN_MOST.cols);
  for (const [cols, rows] of [
    [PLAN_MOST.cols + 1, 3],
    [20, PLAN_MOST.rows + 1],
    [50, 50],
  ] as const)
    expect(() => parsePlan("large", plan(cols, rows))).toThrow("more than the plugin keeps");
  const plugins = join(import.meta.dirname, "../../../apps/server/native/plugins");
  expect(readFileSync(join(plugins, "nostalgia_td.sma"), "utf8")).toContain("g_RowText[PLAN_ROWS][PLAN_COLS + 1]");
});
