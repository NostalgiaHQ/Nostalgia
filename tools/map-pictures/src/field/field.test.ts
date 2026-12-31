import { describe, expect, it } from "vitest";
import type { Collision } from "../adverts/collision";
import type { Face } from "../level";
import type { Vec3 } from "../vector";
import { drawFieldMap, PAPER } from "./draw";
import { fieldFrame } from "./frame";
import { blur, ease } from "./grid";
import { walkedGround } from "./ground";
import { fieldManifestSource } from "./manifest";
import { readRelief } from "./relief";

/** Flat ground at 0 from 0 to `size`, with walls and steps in it: [x0, y0, x1, y1, height]. */
function yard([wide, deep]: readonly [number, number], blocks: readonly (readonly number[])[] = []): Collision {
  const height = (x: number, y: number) => {
    if (x < 16 || y < 16 || x > wide - 16 || y > deep - 16) return Infinity;
    return Math.max(0, ...blocks.filter(([a, b, c, d]) => x > a! && y > b! && x < c! && y < d!).map((b) => b[4]!));
  };
  return {
    mins: [0, 0, -64],
    maxs: [wide, deep, 256],
    stuck: ([x, y, z]) => z - 36 < height(x, y),
    clear: () => true,
    sees: () => true,
    parts: [],
    climbs: [],
  };
}

const slab = (x0: number, y0: number, x1: number, y1: number, z: number, texture = "stone"): Face => ({
  points: [
    [x0, y0, z],
    [x1, y0, z],
    [x1, y1, z],
    [x0, y1, z],
  ],
  normal: [0, 0, 1],
  texture,
  axes: { s: [1, 0, 0, 0], t: [0, 1, 0, 0] },
  light: null,
});

describe("the ground players walk", () => {
  it("is filled in every 8 units, up steps and not up walls", () => {
    const ground = walkedGround(
      yard(
        [512, 256],
        [
          [200, 0, 232, 256, 16],
          [400, 0, 512, 256, 90],
        ],
      ),
      [[64, 128, 40]],
    );
    const xs = new Set(ground.filter((p) => p[1] === 128).map((p) => p[0]));
    expect([64, 72, 80, 216, 392].every((x) => xs.has(x))).toBe(true);
    expect(Math.max(...xs)).toBeLessThanOrEqual(400);
    expect(ground.find((p) => p[0] === 216)![2]).toBeCloseTo(52, -1);
  });
});

describe("where a field map lies", () => {
  const box = (wide: number, deep: number): Vec3[] => [
    [0, 0, 0],
    [wide, deep, 0],
  ];

  it("lays a map's long side across, as the game does: with y up, or x up and y to the left", () => {
    const across = fieldFrame(box(4000, 1000));
    expect(across).toMatchObject({ x: 2000, y: 500, rotated: true });
    expect(across.at(2000, 500)).toEqual([across.width / 2, across.height / 2]);
    expect(across.at(3000, 500)[0]).toBeGreaterThan(across.width / 2);
    expect(across.at(2000, 900)[1]).toBeLessThan(across.height / 2);
    const up = fieldFrame(box(1000, 4000));
    expect(up.rotated).toBe(false);
    expect(up.at(500, 3000)[0]).toBeLessThan(up.width / 2);
    expect(up.at(900, 2000)[1]).toBeLessThan(up.height / 2);
  });

  it("is four by three, with paper round all of the ground", () => {
    for (const size of [box(4000, 1000), box(3000, 2900), box(900, 5000)]) {
      const frame = fieldFrame(size);
      expect(frame.width * 3).toBe(frame.height * 4);
      for (const [x, y] of size) {
        const [px, py] = frame.at(x, y);
        expect(Math.min(px, py, frame.width - px, frame.height - py)).toBeGreaterThan(90);
      }
    }
  });
});

describe("a field map's drawing", () => {
  // A yard 1,024 by 512: open ground, a room under a roof, deep water, and a wall between the first two.
  const ground = walkedGround(yard([1024, 512], [[480, 0, 544, 440, 90]]), [
    [64, 128, 40],
    [800, 128, 40],
  ]);
  const level = {
    faces: [
      slab(0, 0, 1024, 512, 0),
      slab(480, 0, 544, 440, 90),
      slab(560, 0, 800, 512, 128),
      slab(800, 0, 1024, 512, 96, "!sea"),
      slab(0, 300, 200, 512, 200, "{leaves"),
    ],
  };
  const frame = fieldFrame(ground);
  const index = (x: number, y: number) => {
    const [px, py] = frame.at(x, y).map(Math.floor) as [number, number];
    return py * frame.width + px;
  };

  it("tells open ground, rooms and water apart, and leaves trees out", () => {
    const relief = readRelief(level, ground, frame);
    const at = (x: number, y: number) => {
      const i = index(x, y);
      return [relief.walked[i], relief.roofed[i], relief.water[i]];
    };
    expect(at(250, 250)).toEqual([1, 0, 0]);
    expect(at(100, 400)).toEqual([1, 0, 0]); // under the tree
    expect(at(680, 250)).toEqual([1, 1, 0]);
    expect(at(900, 250)).toEqual([1, 0, 1]); // deep water is no roof
    expect(at(512, 250)).toEqual([0, 0, 0]);
  });

  it("is pale ground, brown rooms, blue water and dark walls on flat paper", () => {
    const { rgb } = drawFieldMap(level, ground);
    const at = (x: number, y: number) => [...rgb.subarray(index(x, y) * 3, index(x, y) * 3 + 3)];
    const light = (c: number[]) => c.reduce((sum, v) => sum + v, 0) / 3;
    const [open, room, sea, wall] = [at(250, 200), at(680, 250), at(900, 250), at(512, 250)] as const;
    expect(light(open)).toBeGreaterThan(light(room) + 20);
    expect(room[0]! - room[2]!).toBeGreaterThan(open[0]! - open[2]!);
    expect(sea[2]!).toBeGreaterThan(sea[0]!);
    expect(light(wall)).toBeLessThan(light(room));
    // Flat paper all round, for the page to go on with.
    expect([...rgb.subarray(0, 3)]).toEqual([...PAPER]);
    expect([...rgb.subarray(-3)]).toEqual([...PAPER]);
  });

  it("is refused for a map nobody can walk", () => {
    expect(() => drawFieldMap(level, [])).toThrow("no ground");
  });
});

it("softens over a reach without losing any of it, and eases from nothing to all", () => {
  const values = new Float32Array(81);
  values[40] = 1;
  const soft = blur(values, 9, 1);
  expect(soft.reduce((sum, v) => sum + v, 0)).toBeCloseTo(1);
  expect(soft[40]).toBeGreaterThan(soft[41]!);
  expect(soft[41]).toBeCloseTo(soft[31]!);
  expect([0, 1, 2, 3, 4].map((v) => ease(1, 3, v))).toEqual([0, 0, 0.5, 1, 1]);
});

it("writes the manifest one map a line, in name order", () => {
  const place = { x: 1, y: -2, zoom: 1.5, rotated: true };
  const source = fieldManifestSource({ dod_zalec: place, dod_anzio: { ...place, rotated: false } });
  expect(source).toContain(
    "  dod_anzio: { x: 1, y: -2, zoom: 1.5, rotated: false },\n  dod_zalec: { x: 1, y: -2, zoom: 1.5, rotated: true },\n",
  );
});
