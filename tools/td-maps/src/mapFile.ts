// Writes a GoldSrc map's source (.map, Valve 220), which the compile tools turn into a .bsp. Only boxes: all a plan needs.

export type Point = readonly [x: number, y: number, z: number];
/** A box's textures: one for every side, or its top, bottom and sides. */
export type Skin = string | { top: string; bottom: string; side: string };
export type Box = { from: Point; to: Point; skin: Skin };
export type Entity = { keys: Readonly<Record<string, string | number>>; boxes?: readonly Box[] };

/** Each side: its texture's place in the skin, three corners clockwise from outside, and its texture's axes. */
const SIDES = [
  { face: "side", at: (a: Point, b: Point) => [a, [a[0], b[1], a[2]], [a[0], b[1], b[2]]], u: "0 1 0", v: "0 0 -1" },
  { face: "side", at: (a: Point, b: Point) => [b, [b[0], b[1], a[2]], [b[0], a[1], a[2]]], u: "0 1 0", v: "0 0 -1" },
  { face: "side", at: (a: Point, b: Point) => [a, [a[0], a[1], b[2]], [b[0], a[1], b[2]]], u: "1 0 0", v: "0 0 -1" },
  { face: "side", at: (a: Point, b: Point) => [b, [a[0], b[1], b[2]], [a[0], b[1], a[2]]], u: "1 0 0", v: "0 0 -1" },
  { face: "bottom", at: (a: Point, b: Point) => [a, [b[0], a[1], a[2]], [b[0], b[1], a[2]]], u: "1 0 0", v: "0 -1 0" },
  { face: "top", at: (a: Point, b: Point) => [b, [b[0], a[1], b[2]], [a[0], a[1], b[2]]], u: "1 0 0", v: "0 -1 0" },
] as const;

function brush({ from, to, skin }: Box): string {
  if (!from.every((low, axis) => low < (to[axis] ?? low))) throw new Error(`a box with no inside: ${from} to ${to}`);
  const sides = SIDES.map(({ face, at, u, v }) => {
    const corners = (at(from, to) as Point[]).map((point) => `( ${point.join(" ")} )`).join(" ");
    return `${corners} ${typeof skin === "string" ? skin : skin[face]} [ ${u} 0 ] [ ${v} 0 ] 0 1 1`;
  });
  return `{\n${sides.join("\n")}\n}`;
}

export function writeMap(entities: readonly Entity[]): string {
  return entities
    .map(({ keys, boxes = [] }) => {
      const lines = Object.entries(keys).map(([key, value]) => `"${key}" "${value}"`);
      return ["{", ...lines, ...boxes.map(brush), "}"].join("\n");
    })
    .join("\n")
    .concat("\n");
}
