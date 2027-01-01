// Writes a GoldSrc map's source (.map, Valve 220), which the compile tools turn into a .bsp: boxes, and any solid without
// dents (solids.ts makes those).

export type Point = readonly [x: number, y: number, z: number];
/** A box's textures: one for every side, or its top, bottom and sides. */
export type Skin = string | { top: string; bottom: string; side: string };
/** `along` moves the texture on the sides, for one that has to start where the box does. */
export type Box = { from: Point; to: Point; skin: Skin; along?: number };
/** One side of a solid: three of its points, clockwise from outside, and how its texture lies on it. */
export type Side = {
  points: readonly [Point, Point, Point];
  /** All of its corners, in no order: for whoever measures the solid. */
  corners: readonly Point[];
  texture: string;
  /** The texture's directions, how many units one of its pixels takes along each, and how far it is moved. */
  u: Point;
  v: Point;
  scale: readonly [u: number, v: number];
  shift: readonly [u: number, v: number];
};
export type Solid = readonly Side[];
export type Entity = {
  keys: Readonly<Record<string, string | number>>;
  boxes?: readonly Box[];
  solids?: readonly Solid[];
};

/** Each side: its texture's place in the skin, three corners clockwise from outside, and its texture's axes. */
const SIDES = [
  { face: "side", at: (a: Point, b: Point) => [a, [a[0], b[1], a[2]], [a[0], b[1], b[2]]], u: "0 1 0", v: "0 0 -1" },
  { face: "side", at: (a: Point, b: Point) => [b, [b[0], b[1], a[2]], [b[0], a[1], a[2]]], u: "0 1 0", v: "0 0 -1" },
  { face: "side", at: (a: Point, b: Point) => [a, [a[0], a[1], b[2]], [b[0], a[1], b[2]]], u: "1 0 0", v: "0 0 -1" },
  { face: "side", at: (a: Point, b: Point) => [b, [a[0], b[1], b[2]], [a[0], b[1], a[2]]], u: "1 0 0", v: "0 0 -1" },
  { face: "bottom", at: (a: Point, b: Point) => [a, [b[0], a[1], a[2]], [b[0], b[1], a[2]]], u: "1 0 0", v: "0 -1 0" },
  { face: "top", at: (a: Point, b: Point) => [b, [b[0], a[1], b[2]], [a[0], a[1], b[2]]], u: "1 0 0", v: "0 -1 0" },
] as const;

function brush({ from, to, skin, along = 0 }: Box): string {
  if (!from.every((low, axis) => low < (to[axis] ?? low))) throw new Error(`a box with no inside: ${from} to ${to}`);
  const sides = SIDES.map(({ face, at, u, v }) => {
    const corners = (at(from, to) as Point[]).map((point) => `( ${point.join(" ")} )`).join(" ");
    return `${corners} ${typeof skin === "string" ? skin : skin[face]} [ ${u} ${face === "side" ? along : 0} ] [ ${v} 0 ] 0 1 1`;
  });
  return `{\n${sides.join("\n")}\n}`;
}

/** As few digits as place a corner exactly enough. */
const short = (value: number) => String(Math.round(value * 1000) / 1000 || 0);
const spot = (point: Point) => point.map(short).join(" ");

function solidBrush(solid: Solid): string {
  const sides = solid.map(
    ({ points, texture, u, v, scale, shift }) =>
      `${points.map((point) => `( ${spot(point)} )`).join(" ")} ${texture} ` +
      `[ ${spot(u)} ${short(shift[0])} ] [ ${spot(v)} ${short(shift[1])} ] 0 ${scale.map(short).join(" ")}`,
  );
  return `{\n${sides.join("\n")}\n}`;
}

export function writeMap(entities: readonly Entity[]): string {
  return entities
    .map(({ keys, boxes = [], solids = [] }) => {
      const lines = Object.entries(keys).map(([key, value]) => `"${key}" "${value}"`);
      return ["{", ...lines, ...boxes.map(brush), ...solids.map(solidBrush), "}"].join("\n");
    })
    .join("\n")
    .concat("\n");
}
