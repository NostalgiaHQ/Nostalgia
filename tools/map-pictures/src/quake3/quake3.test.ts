import { describe, expect, it } from "vitest";
import { choose } from "../adverts/choose";
import type { Vec3 } from "../vector";
import { CONTENTS, readQuake3Map, tessellate, type Vertex } from "./bsp";
import { crosses, quake3Collision } from "./collision";
import { quake3Scene } from "./level";
import { quake3WallLight } from "./light";
import { drawQuake3Map } from "./picture";
import type { Shader } from "./shaders";

type Block = { mins: Vec3; maxs: Vec3; shader?: number };
type Quad = { points: [Vec3, Vec3, Vec3, Vec3]; normal: Vec3; shader?: number };
type Curve = { points: Vec3[]; width: number };

const SHADERS = [
  { name: "textures/gothic_wall/plain", surface: 0, contents: CONTENTS.solid },
  { name: "textures/skies/night", surface: 0x4, contents: CONTENTS.solid },
  { name: "textures/common/clip", surface: 0x80, contents: CONTENTS.playerClip },
];

/** A map file with one leaf: boxes that stop a player, flat faces, curved ones, and one lightmap of one grey. */
function mapFile(blocks: Block[], quads: Quad[], curves: Curve[], entities: string, light = 40): Uint8Array {
  const ints = (...values: number[]) => Buffer.from(new Int32Array(values).buffer);
  const floats = (...values: number[]) => Buffer.from(new Float32Array(values).buffer);
  const name = (text: string) => Buffer.concat([Buffer.from(text), Buffer.alloc(64 - text.length)]);
  const sides: number[][] = blocks.flatMap(({ mins, maxs }) =>
    [0, 1, 2].flatMap((k) => {
      const axis = [0, 1, 2].map((i) => (i === k ? 1 : 0));
      return [
        [...axis, maxs[k]!],
        [...axis.map((value) => -value), -mins[k]!],
      ];
    }),
  );
  const vertex = ([x, y, z]: Vec3, s: number, t: number) =>
    Buffer.concat([floats(x, y, z, s, t, s, t, 0, 0, 1), Buffer.alloc(4)]);
  const corners = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ] as const;
  const flat = quads.flatMap(({ points }) => points.map((p, i) => vertex(p, corners[i]![0], corners[i]![1])));
  const curved = curves.flatMap(({ points }) => points.map((p) => vertex(p, 0, 0)));
  const surface = (shader: number, kind: number, first: number, count: number, indexes: number, normal: Vec3, w = 0) =>
    Buffer.concat([
      ints(shader, -1, kind, first, count, 0, indexes, 0, 0, 0, 128, 128),
      floats(...Array<number>(9).fill(0), ...normal),
      ints(w, w ? count / w : 0),
    ]);
  let at = quads.length * 4;
  const lumps: Buffer[] = Array.from({ length: 17 }, () => Buffer.alloc(0));
  lumps[0] = Buffer.from(entities + "\0");
  lumps[1] = Buffer.concat(SHADERS.map((s) => Buffer.concat([name(s.name), ints(s.surface, s.contents)])));
  lumps[2] = Buffer.concat([...sides, [1, 0, 0, 99999]].map((plane) => floats(...plane)));
  // Everything is behind the one plane of the tree, in leaf 0: the other is empty.
  lumps[3] = ints(sides.length, -2, -1, 0, 0, 0, 0, 0, 0);
  lumps[4] = Buffer.concat([
    ints(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, blocks.length),
    ints(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0),
  ]);
  lumps[6] = ints(...blocks.map((_, i) => i));
  lumps[7] = Buffer.concat([
    floats(-1024, -1024, -64, 1024, 1024, 1024),
    ints(0, quads.length + curves.length, 0, blocks.length),
  ]);
  lumps[8] = ints(...blocks.flatMap(({ shader = 0 }, i) => [i * 6, 6, shader]));
  lumps[9] = ints(...sides.flatMap((_, i) => [i, 0]));
  lumps[10] = Buffer.concat([...flat, ...curved]);
  lumps[11] = ints(0, 1, 2, 0, 2, 3);
  lumps[13] = Buffer.concat([
    ...quads.map(({ normal, shader = 0 }, i) => surface(shader, 1, i * 4, 4, 6, normal)),
    ...curves.map(({ points, width }) => {
      const first = at;
      at += points.length;
      return surface(0, 2, first, points.length, 0, [0, 0, 0], width);
    }),
  ]);
  lumps[14] = Buffer.alloc(128 * 128 * 3, light);
  let offset = 8 + 17 * 8;
  const directory = lumps.map((lump) => {
    const entry = ints(offset, lump.length);
    offset += lump.length;
    return entry;
  });
  return Buffer.concat([Buffer.from("IBSP"), ints(46), ...directory, ...lumps]);
}

/** A hall of 1024 by 1024 by 512 with one plain wall to hang a sign on, at its east end. */
const WALLS: Block[] = [
  { mins: [-600, -600, -64], maxs: [600, 600, 0] },
  { mins: [-600, -600, 512], maxs: [600, 600, 576] },
  { mins: [512, -600, 0], maxs: [600, 600, 512] },
  { mins: [-600, -600, 0], maxs: [-512, 600, 512] },
  { mins: [-512, 512, 0], maxs: [512, 600, 512] },
  { mins: [-512, -600, 0], maxs: [512, -512, 512] },
];
const EAST: Quad = {
  points: [
    [512, -512, 0],
    [512, 512, 0],
    [512, 512, 512],
    [512, -512, 512],
  ],
  normal: [-1, 0, 0],
};
const START = '{\n"classname" "worldspawn"\n}\n{\n"classname" "info_player_deathmatch"\n"origin" "0 0 40"\n}\n';

const hall = (blocks: Block[] = [], quads: Quad[] = [], curves: Curve[] = [], light?: number, things = "") =>
  readQuake3Map(mapFile([...WALLS, ...blocks], [EAST, ...quads], curves, START + things, light));

describe("a Quake III Arena map", () => {
  it("is read as its things, its walls and its solids, without the sky", () => {
    const sky: Quad = { ...EAST, shader: 1 };
    const map = hall([], [sky]);
    expect(map.entities.map((thing) => thing.classname)).toEqual(["worldspawn", "info_player_deathmatch"]);
    expect(map.flat.map(({ shader, normal, triangles }) => [shader, normal, triangles.length])).toEqual([
      ["textures/gothic_wall/plain", [-1, 0, 0], 2],
    ]);
    expect(map.brushes).toHaveLength(6);
    expect(map.brushes.every((brush) => brush.sides.length === 6)).toBe(true);
  });

  it("may be Enemy Territory's, whose maps are laid out the same", () => {
    const bsp = mapFile(WALLS, [EAST], [], START);
    new DataView(bsp.buffer, bsp.byteOffset).setInt32(4, 47, true);
    expect(readQuake3Map(bsp).brushes).toHaveLength(6);
  });

  it("is refused when it is another game's", () => {
    expect(() => readQuake3Map(new Uint8Array(400))).toThrow(/not a map of an id Tech 3 game/);
  });

  it("stops a player at its solids and at what only players bump into, and the eye at the solids alone", () => {
    const clip: Block = { mins: [100, -512, 0], maxs: [116, 512, 512], shader: 2 };
    const map = quake3Collision(hall([clip]));
    expect(map.stuck([0, 0, 37])).toBe(false);
    expect(map.stuck([0, 0, 35])).toBe(true); // in the floor
    expect(map.stuck([0, 0, 512 - 19])).toBe(true); // in the ceiling
    expect(map.stuck([90, 0, 37])).toBe(true);
    expect(map.clear([108, 0, 37])).toBe(true);
    expect(map.sees([0, 0, 50], [500, 0, 50])).toBe(true);
    expect(map.sees([0, 0, 50], [550, 0, 50])).toBe(false);
  });

  it("has doors a player opens, which no sign may touch", () => {
    const map = hall();
    map.models.push({ mins: [200, -64, 0], maxs: [216, 64, 128], firstBrush: 6, brushes: 1 });
    map.brushes.push(
      readQuake3Map(mapFile([{ mins: [200, -64, 0], maxs: [216, 64, 128] }], [EAST], [], START)).brushes[0]!,
    );
    map.entities.push({ classname: "func_door", model: "*1" }, { classname: "trigger_push", model: "*1" });
    const collision = quake3Collision(map);
    expect(collision.parts).toEqual([{ mins: [200, -64, 0], maxs: [216, 64, 128] }]);
    expect(collision.stuck([208, 0, 40])).toBe(true);
    expect(collision.stuck([208, 0, 40], true)).toBe(false);
  });

  it("has curves that block the eye and keep signs away, but aren't walls", () => {
    const arch: Curve = {
      width: 3,
      points: [-100, 0, 100].flatMap((y) => [0, 60, 200].map((z): Vec3 => [300, y, z])),
    };
    const map = hall([], [], [arch]);
    const collision = quake3Collision(map);
    expect(map.flat).toHaveLength(1);
    expect(collision.sees([0, 0, 50], [500, 0, 50])).toBe(false);
    expect(collision.sees([0, 0, 300], [500, 0, 300])).toBe(true);
    expect(collision.clear([303, 0, 50])).toBe(false);
    expect(collision.clear([320, 0, 50])).toBe(true);
  });

  it("gets its sign high on the plain wall, as bright as the wall", () => {
    const map = hall([], [], [], 40);
    const { choices } = choose(quake3Scene(map), quake3Collision(map));
    expect(choices).toHaveLength(1);
    const [sign] = choices;
    expect(sign!.centre[0]).toBeCloseTo(512);
    expect(Math.abs(sign!.yaw)).toBe(180);
    expect(sign!.centre[2] - sign!.height / 2).toBeGreaterThan(136);
    expect(quake3WallLight(map, sign!)).toBe(160);
  });

  it("never shows a wall brighter than a screen can", () => {
    const map = hall([], [], [], 200);
    expect(quake3WallLight(map, { centre: [512, 0, 256], yaw: 180, width: 128, height: 64 })).toBe(255);
    expect(quake3WallLight(map, { centre: [0, 0, 256], yaw: 180, width: 128, height: 64 })).toBeNull();
  });

  it("counts the places its things are at as reached", () => {
    const map = hall(
      [],
      [],
      [],
      40,
      '{\n"classname" "weapon_railgun"\n"origin" "8 16 300"\n}\n{\n"classname" "light"\n}\n',
    );
    expect(quake3Scene(map).entities.map((thing) => thing.origin)).toEqual(["0 0 40", "8 16 300"]);
  });
});

describe("a picture of a map", () => {
  const FLOOR: Quad = {
    points: [
      [-512, -512, 0],
      [512, -512, 0],
      [512, 512, 0],
      [-512, 512, 0],
    ],
    normal: [0, 0, 1],
  };
  /** A Targa picture of one pixel. */
  const red = new Uint8Array([0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 24, 0, 0, 0, 255]);
  const files = { names: [], read: (name: string) => (name === "textures/gothic_wall/plain.tga" ? red : undefined) };
  const draw = (quads: Quad[], shaders: [string, Shader][] = [], light = 40) =>
    drawQuake3Map(readQuake3Map(mapFile([], quads, [], START, light)), files, new Map(shaders), 1.6);

  it("is painted with the map's images, in its light", async () => {
    const [dim, bright] = [await draw([FLOOR], [], 20), await draw([FLOOR], [], 60)];
    const middle = ({ width, height, color }: typeof dim.frame) => {
      const i = (Math.floor(height / 2) * width + Math.floor(width / 2)) * 3;
      return Array.from(color.subarray(i, i + 3));
    };
    expect(dim.missing).toEqual([]);
    expect(middle(dim.frame)[0]).toBeGreaterThan(0.3);
    expect(middle(bright.frame)[0]).toBeGreaterThan(middle(dim.frame)[0]! + 0.2);
    expect(middle(bright.frame).slice(1)).toEqual([0, 0]);
  });

  it("leaves out what is only light in the air, and what lies far under the players", async () => {
    const at = (x: number, y: number): Vec3 => [x, y, -4000];
    const deep: Quad = { ...FLOOR, points: [at(-4096, -4096), at(4096, -4096), at(4096, 4096), at(-4096, 4096)] };
    const [alone, both] = [await draw([FLOOR]), await draw([FLOOR, deep])];
    expect(both.frame.height).toBe(alone.frame.height);
    const beam: Shader = { image: "textures/gothic_wall/plain", faint: true, holes: false };
    await expect(draw([FLOOR], [["textures/gothic_wall/plain", beam]])).rejects.toThrow("nothing to draw");
  });

  it("names the images it can't find", async () => {
    const lost: Shader = { image: "textures/lost.tga", faint: false, holes: false };
    expect((await draw([FLOOR], [["textures/gothic_wall/plain", lost]])).missing).toEqual(["textures/lost.tga"]);
  });
});

describe("curves and lines", () => {
  const at = (x: number, y: number, z: number): Vertex => ({
    at: [x, y, z],
    light: [0, 0],
    picture: [0, 0],
    normal: [0, 0, 1],
    color: [0, 0, 0],
  });

  it("cuts a curve into triangles that keep its corners and bend between them", () => {
    const points = [0, 1, 2].flatMap((y) => [at(0, y, 0), at(1, y, 2), at(2, y, 0)]);
    const corners = tessellate(points, 3).flat();
    const has = (x: number, y: number, z: number) =>
      corners.some(({ at: p }) => Math.hypot(p[0] - x, p[1] - y, p[2] - z) < 1e-6);
    expect([has(0, 0, 0), has(2, 2, 0), has(1, 1, 1)]).toEqual([true, true, true]);
  });

  it("finds a line through a triangle from either side, and not beside it or short of it", () => {
    const triangle = [at(0, 0, 0), at(10, 0, 0), at(0, 10, 0)] as const;
    expect(crosses(triangle, [2, 2, 5], [2, 2, -5])).toBe(true);
    expect(crosses(triangle, [2, 2, -5], [2, 2, 5])).toBe(true);
    expect(crosses(triangle, [8, 8, 5], [8, 8, -5])).toBe(false);
    expect(crosses(triangle, [2, 2, 5], [2, 2, 1])).toBe(false);
  });
});
