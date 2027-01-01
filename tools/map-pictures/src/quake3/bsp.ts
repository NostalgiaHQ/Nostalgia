// A Quake III Arena map (IBSP version 46), or one of Enemy Territory's (47, laid out the same), as the tools for the
// advertisement signs and its picture need it: its flat faces, its curved surfaces and models as triangles, its brushes and its
// lightmaps, which Enemy Territory keeps in pictures beside the map.
import type { Vec3 } from "../vector";

const VERSIONS: readonly number[] = [46, 47];
const LUMP = {
  entities: 0,
  shaders: 1,
  planes: 2,
  nodes: 3,
  leafs: 4,
  leafBrushes: 6,
  models: 7,
  brushes: 8,
  brushSides: 9,
  vertices: 10,
  indexes: 11,
  surfaces: 13,
  lightmaps: 14,
} as const;
const LUMPS = 17;

/** What a brush stops, from the flags of its shader. */
export const CONTENTS = { solid: 1, playerClip: 0x10000, translucent: 0x20000000 } as const;
/** Surfaces that are never drawn as a wall: the sky, and the compile tools' own. */
const SURFACE = { sky: 0x4, noDraw: 0x80, hint: 0x100, skip: 0x200 } as const;
const UNSEEN = SURFACE.sky | SURFACE.noDraw | SURFACE.hint | SURFACE.skip;

const KIND = { planar: 1, patch: 2, mesh: 3 } as const;

/** Pixels along each side of a lightmap. */
export const LIGHTMAP = 128;

export type Vertex = {
  at: Vec3;
  /** Where its light is in the lightmap, 0 to 1. */
  light: readonly [number, number];
  /** Where it is on its picture, 1 being the whole picture. */
  picture: readonly [number, number];
  /** Facing whoever can see it. */
  normal: Vec3;
  /** Its own light, 0 to 255, for a surface without a lightmap. */
  color: Vec3;
};
export type Triangle = readonly [Vertex, Vertex, Vertex];

export type Surface = {
  shader: string;
  normal: Vec3;
  triangles: Triangle[];
  /** The number of its lightmap: negative for none. */
  lightmap: number;
};

/** A solid with flat sides: a point is inside when it is behind all of them. */
export type Brush = { contents: number; sides: { normal: Vec3; distance: number }[] };

export type Node = { plane: number; front: number; back: number };

export type Quake3Map = {
  entities: Record<string, string>[];
  mins: Vec3;
  maxs: Vec3;
  /** The world's flat faces that a player sees. */
  flat: Surface[];
  /** Its curved surfaces and models. */
  shaped: Surface[];
  lightmaps: Uint8Array;
  brushes: Brush[];
  planes: { normal: Vec3; distance: number }[];
  nodes: Node[];
  /** The numbers of the brushes in each leaf of the tree. */
  leafs: number[][];
  /** The world (0) and each moving part: its corners and its brushes. */
  models: { mins: Vec3; maxs: Vec3; firstBrush: number; brushes: number }[];
};

const latin1 = new TextDecoder("latin1");

/** The map's things: `{ "key" "value" ... }`, one after another. */
export function parseEntities(text: string): Record<string, string>[] {
  return [...text.matchAll(/\{([^}]*)\}/g)].map(([, body]) =>
    Object.fromEntries([...body!.matchAll(/"([^"]*)"\s+"([^"]*)"/g)].map(([, key, value]) => [key!, value!])),
  );
}

/** Steps a curve is cut into, along each of its sides. */
const STEPS = 6;

const mix = (a: Vertex, b: Vertex, c: Vertex, t: number): Vertex => {
  const [p, q, r] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t];
  const blend = (x: number, y: number, z: number) => x * p + y * q + z * r;
  const three = (x: Vec3, y: Vec3, z: Vec3): Vec3 => [
    blend(x[0], y[0], z[0]),
    blend(x[1], y[1], z[1]),
    blend(x[2], y[2], z[2]),
  ];
  return {
    at: three(a.at, b.at, c.at),
    light: [blend(a.light[0], b.light[0], c.light[0]), blend(a.light[1], b.light[1], c.light[1])],
    picture: [blend(a.picture[0], b.picture[0], c.picture[0]), blend(a.picture[1], b.picture[1], c.picture[1])],
    normal: three(a.normal, b.normal, c.normal),
    color: three(a.color, b.color, c.color),
  };
};

/** A curved surface as triangles: each 3 by 3 of its points is a curve both ways. */
export function tessellate(points: readonly Vertex[], width: number): Triangle[] {
  const height = points.length / width;
  const out: Triangle[] = [];
  for (let row = 0; row + 2 < height; row += 2) {
    for (let column = 0; column + 2 < width; column += 2) {
      const point = (x: number, y: number) => points[(row + y) * width + column + x]!;
      const at = (u: number, v: number) =>
        mix(
          mix(point(0, 0), point(1, 0), point(2, 0), u),
          mix(point(0, 1), point(1, 1), point(2, 1), u),
          mix(point(0, 2), point(1, 2), point(2, 2), u),
          v,
        );
      for (let y = 0; y < STEPS; y++) {
        for (let x = 0; x < STEPS; x++) {
          const [a, b] = [at(x / STEPS, y / STEPS), at((x + 1) / STEPS, y / STEPS)];
          const [c, d] = [at(x / STEPS, (y + 1) / STEPS), at((x + 1) / STEPS, (y + 1) / STEPS)];
          out.push([a, b, c], [b, d, c]);
        }
      }
    }
  }
  return out;
}

export function readQuake3Map(bsp: Uint8Array): Quake3Map {
  const view = new DataView(bsp.buffer, bsp.byteOffset, bsp.byteLength);
  if (
    bsp.length < 8 + LUMPS * 8 ||
    latin1.decode(bsp.subarray(0, 4)) !== "IBSP" ||
    !VERSIONS.includes(view.getInt32(4, true))
  )
    throw new Error("not a map of an id Tech 3 game");
  const int = (at: number) => view.getInt32(at, true);
  const float = (at: number) => view.getFloat32(at, true);
  const vec = (at: number): Vec3 => [float(at), float(at + 4), float(at + 8)];
  const lump = (index: number) => {
    const [offset, length] = [int(8 + index * 8), int(12 + index * 8)];
    if (offset < 0 || length < 0 || offset + length > bsp.length) throw new Error("a part of the map is out of range");
    return { offset, length };
  };
  const list = <T>(index: number, size: number, read: (at: number) => T): T[] => {
    const { offset, length } = lump(index);
    return Array.from({ length: Math.floor(length / size) }, (_, i) => read(offset + i * size));
  };
  const text = (at: number, length: number) => latin1.decode(bsp.subarray(at, at + length)).replace(/\0.*$/s, "");

  const shaders = list(LUMP.shaders, 72, (at) => ({
    name: text(at, 64).toLowerCase(),
    surface: int(at + 64),
    contents: int(at + 68),
  }));
  const planes = list(LUMP.planes, 16, (at) => ({ normal: vec(at), distance: float(at + 12) }));
  const sides = list(LUMP.brushSides, 8, (at) => planes[int(at)]!);
  const brushes = list(LUMP.brushes, 12, (at) => ({
    contents: shaders[int(at + 8)]?.contents ?? 0,
    sides: sides.slice(int(at), int(at) + int(at + 4)),
  }));
  const inLeafs = list(LUMP.leafBrushes, 4, int);
  const vertices = list(LUMP.vertices, 44, (at): Vertex => ({
    at: vec(at),
    light: [float(at + 20), float(at + 24)],
    picture: [float(at + 12), float(at + 16)],
    normal: vec(at + 28),
    color: [bsp[at + 40]!, bsp[at + 41]!, bsp[at + 42]!],
  }));
  const indexes = list(LUMP.indexes, 4, int);
  const models = list(LUMP.models, 40, (at) => ({
    mins: vec(at),
    maxs: vec(at + 12),
    firstSurface: int(at + 24),
    surfaces: int(at + 28),
    firstBrush: int(at + 32),
    brushes: int(at + 36),
  }));
  const world = models[0];
  if (!world) throw new Error("the map has no world");

  const [flat, shaped]: [Surface[], Surface[]] = [[], []];
  const { offset } = lump(LUMP.surfaces);
  for (let i = world.firstSurface; i < world.firstSurface + world.surfaces; i++) {
    const at = offset + i * 104;
    const shader = shaders[int(at)];
    const kind = int(at + 8);
    if (!shader || shader.surface & UNSEEN) continue;
    const own = vertices.slice(int(at + 12), int(at + 12) + int(at + 16));
    const corners = indexes.slice(int(at + 20), int(at + 20) + int(at + 24)).map((index) => own[index]!);
    const surface = { shader: shader.name, normal: vec(at + 84), lightmap: int(at + 28) };
    if (kind === KIND.patch) shaped.push({ ...surface, triangles: tessellate(own, int(at + 96)) });
    if (kind !== KIND.planar && kind !== KIND.mesh) continue;
    const triangles: Triangle[] = [];
    for (let k = 0; k + 2 < corners.length; k += 3) triangles.push([corners[k]!, corners[k + 1]!, corners[k + 2]!]);
    (kind === KIND.planar ? flat : shaped).push({ ...surface, triangles });
  }

  const things = lump(LUMP.entities);
  const maps = lump(LUMP.lightmaps);
  return {
    entities: parseEntities(text(things.offset, things.length)),
    mins: world.mins,
    maxs: world.maxs,
    flat,
    shaped,
    lightmaps: bsp.subarray(maps.offset, maps.offset + maps.length),
    brushes,
    planes,
    nodes: list(LUMP.nodes, 36, (at) => ({ plane: int(at), front: int(at + 4), back: int(at + 8) })),
    leafs: list(LUMP.leafs, 48, (at) => inLeafs.slice(int(at + 40), int(at + 40) + int(at + 44))),
    models,
  };
}
