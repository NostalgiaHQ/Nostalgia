// The shapes scenery is made of: each a solid without dents, given by its corners and painted side by side. Pieces are
// described the way a builder looks at a wall: along it to the right, out of it towards them, and up.
import type { Point, Side, Solid } from "./mapFile.ts";

/** Where a piece stands and which way its front faces. `flush` with a wall, its sides at the wall are never seen. */
export type Frame = { at: Point; along: readonly [number, number]; out: readonly [number, number]; flush?: true };
export type Range = readonly [low: number, high: number];
/** A texture; stretched over the whole side with `fit`, which needs its size, or only its `part` from top to bottom. */
export type Paint =
  | string
  | {
      t: string;
      scale?: number;
      fit?: readonly [width: number, height: number];
      part?: readonly [from: number, to: number];
    };
export type Paints = Paint | { top?: Paint; bottom?: Paint; front?: Paint; back?: Paint; side: Paint };

/** A frame whose front faces `yaw`, in degrees anticlockwise from east. */
export function frame(at: Point, yaw: number): Frame {
  const turn = (yaw * Math.PI) / 180;
  const [x, y] = [Math.cos(turn), Math.sin(turn)].map((value) => Math.round(value * 1e6) / 1e6) as [number, number];
  return { at, along: [-y, x], out: [x, y] };
}
/** A frame on a wall: what stands against it needs no back. */
export const onWall = (at: Point, yaw: number): Frame => ({ ...frame(at, yaw), flush: true });
/** The same frame moved, in its own directions. */
export const moved = (f: Frame, along: number, out: number, up = 0): Frame => ({
  ...f,
  at: place(f, [along, out, up]),
});
export const place = ({ at, along, out }: Frame, [a, o, z]: Point): Point => [
  at[0] + a * along[0] + o * out[0],
  at[1] + a * along[1] + o * out[1],
  at[2] + z,
];

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const times = (a: Point, by: number): Point => [a[0] * by, a[1] * by, a[2] * by];
const unit = (a: Point): Point => times(a, 1 / Math.hypot(...a));

function pick(paints: Paints, normal: Point, { out }: Frame): Paint {
  if (typeof paints === "string" || "t" in paints) return paints;
  if (normal[2] > 0.35) return paints.top ?? paints.side;
  if (normal[2] < -0.7) return paints.bottom ?? paints.side;
  const forward = normal[0] * out[0] + normal[1] * out[1];
  return (forward > 0.7 ? paints.front : forward < -0.7 ? paints.back : undefined) ?? paints.side;
}

/** A side no one can see: the back of what is on a wall, or the underside of what is on the ground. */
function hidden(normal: Point, corners: readonly Point[], { at, out, flush }: Frame): boolean {
  if (!flush) return false;
  const behind = (point: Point) => (point[0] - at[0]) * out[0] + (point[1] - at[1]) * out[1] < 0.05;
  const back = normal[0] * out[0] + normal[1] * out[1] < -0.9 && corners.every(behind);
  return back || (normal[2] < -0.9 && corners.every((point) => point[2] < 0.05));
}

/** A side's texture: upright on walls, down the slope on roofs, along the piece on floors. */
function painted(paint: Paint, normal: Point, corners: readonly Point[], f: Frame): Omit<Side, "points" | "corners"> {
  const flat = Math.abs(normal[2]) > 0.999;
  const u: Point = flat ? [f.along[0], f.along[1], 0] : unit(cross(times(normal, -1), [0, 0, 1]));
  const v: Point = flat
    ? [f.out[0], f.out[1], 0]
    : unit([normal[0] * normal[2], normal[1] * normal[2], normal[2] ** 2 - 1]);
  if (typeof paint === "string") return { texture: paint, u, v, scale: [1, 1], shift: [0, 0] };
  const { t: texture, scale = 1, fit, part = [0, 1] } = paint;
  if (!fit) return { texture, u, v, scale: [scale, scale], shift: [0, 0] };
  const spans = [u, v].map((axis, i) => {
    const reach = corners.map((corner) => dot(corner, axis));
    const low = Math.min(...reach);
    const [from, to] = i ? part : [0, 1];
    const each = (Math.max(...reach) - low) / ((fit[i] ?? 1) * (to - from));
    return [each, from * (fit[i] ?? 1) - low / each] as const;
  });
  const [[su, mu] = [1, 0], [sv, mv] = [1, 0]] = spans;
  return { texture, u, v, scale: [su, sv], shift: [mu, mv] };
}

/** The solid around these corners, given in the frame's directions. */
export function solid(f: Frame, corners: readonly Point[], paints: Paints): Solid {
  const points = corners.map((corner) => place(f, corner));
  const sides: Side[] = [];
  const seen: { normal: Point; far: number }[] = [];
  for (let i = 0; i < points.length; i++)
    for (let j = i + 1; j < points.length; j++)
      for (let k = j + 1; k < points.length; k++) {
        const [a, b, c] = [points[i]!, points[j]!, points[k]!];
        const across = cross(minus(b, a), minus(c, a));
        if (Math.hypot(...across) < 0.05) continue;
        const facing = unit(across);
        const reach = points.map((point) => dot(minus(point, a), facing));
        const [low, high] = [Math.min(...reach), Math.max(...reach)];
        if (low < -0.02 && high > 0.02) continue;
        if (low > -0.02 && high < 0.02) throw new Error(`a solid with no inside: ${corners.join(" / ")}`);
        const outward = high > 0.02;
        const normal = outward ? times(facing, -1) : facing;
        const far = dot(normal, a);
        if (seen.some((other) => dot(other.normal, normal) > 0.99995 && Math.abs(other.far - far) < 0.05)) continue;
        seen.push({ normal, far });
        const on = points.filter((_, p) => Math.abs(reach[p]!) < 0.02);
        // Clockwise from outside, where `facing` is what anticlockwise gives.
        sides.push({
          points: outward ? [a, b, c] : [a, c, b],
          corners: on,
          ...painted(hidden(normal, on, f) ? "NULL" : pick(paints, normal, f), normal, on, f),
        });
      }
  if (sides.length < 4) throw new Error(`a solid with ${sides.length} sides: ${corners.join(" / ")}`);
  return sides;
}

export const box = (f: Frame, [a0, a1]: Range, [o0, o1]: Range, [z0, z1]: Range, paints: Paints): Solid =>
  solid(
    f,
    [a0, a1].flatMap((a) => [o0, o1].flatMap((o) => [z0, z1].map((z): Point => [a, o, z]))),
    paints,
  );

/** A flat outline on the wall, seen from the front, as thick as `out`. */
export const slab = (
  f: Frame,
  outline: readonly (readonly [a: number, z: number])[],
  out: Range,
  paints: Paints,
): Solid =>
  solid(
    f,
    outline.flatMap(([a, z]) => out.map((o): Point => [a, o, z])),
    paints,
  );

const ring = (sides: number, radius: number, z: number, turn = 0): Point[] =>
  Array.from({ length: sides }, (_, i) => {
    const angle = ((i + turn) / sides) * 2 * Math.PI;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius, z];
  });

/** A round post: `low` its radius at the foot, `high` at the top, where 0 makes it a cone. */
export const column = (f: Frame, sides: number, low: number, high: number, [z0, z1]: Range, paints: Paints): Solid =>
  solid(f, [...ring(sides, low, z0, 0.5), ...(high ? ring(sides, high, z1, 0.5) : [[0, 0, z1] as Point])], paints);

/** A post that leans: round at both ends, each with its own middle. Posts that share an end meet without a step. */
export const leaning = (
  f: Frame,
  sides: number,
  [foot, low]: readonly [middle: Point, radius: number],
  [head, high]: readonly [middle: Point, radius: number],
  paints: Paints,
): Solid => {
  const around = ([a, o, z]: Point, radius: number) =>
    ring(sides, radius, z, 0.5).map(([x, y, up]): Point => [a + x, o + y, up]);
  return solid(f, [...around(foot, low), ...around(head, high)], paints);
};

/** A dome, in bands. */
export function dome(f: Frame, radius: number, height: number, paints: Paints, sides = 10, bands = 3): Solid[] {
  const at = (i: number) => (i / bands) * (Math.PI / 2);
  return Array.from({ length: bands }, (_, i) =>
    column(
      f,
      sides,
      radius * Math.cos(at(i)),
      i + 1 < bands ? radius * Math.cos(at(i + 1)) : 0,
      [height * Math.sin(at(i)), height * Math.sin(at(i + 1))],
      paints,
    ),
  );
}

/** A round arch over an opening `width` wide: its stones, and the wall that fills the corners above it. */
export function arch(
  f: Frame,
  {
    width,
    spring,
    thick,
    top,
    out,
    wall,
  }: { width: number; spring: number; thick: number; top: number; out: Range; wall: Range },
  stone: Paints,
  fill: Paints,
  parts = 10,
): { stones: Solid[]; corners: Solid[] } {
  const radius = width / 2;
  const at = (i: number, r: number) => {
    const angle = Math.PI * (1 - i / parts);
    return [Math.cos(angle) * r, spring + Math.sin(angle) * r] as const;
  };
  const stones = Array.from({ length: parts }, (_, i) =>
    slab(f, [at(i, radius), at(i + 1, radius), at(i + 1, radius + thick), at(i, radius + thick)], out, stone),
  );
  for (const side of [-1, 1]) {
    const edge = [side * radius, side * (radius + thick)].toSorted((a, b) => a - b) as [number, number];
    stones.push(box(f, edge, out, [0, spring], stone));
  }
  const corners = Array.from({ length: parts }, (_, i) => {
    const [a, b] = [at(i, radius), at(i + 1, radius)];
    return slab(f, [a, b, [b[0], top], [a[0], top]], wall, fill);
  });
  return { stones, corners };
}

/** A number generator that gives the same row again for the same seed, so that a map is the same each time it is made. */
export type Random = { (): number; of: <T>(items: readonly T[]) => T; between: (low: number, high: number) => number };
export function random(seed: number): Random {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(next, {
    of: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)]!,
    between: (low: number, high: number) => low + next() * (high - low),
  });
}

/** A boulder: a rough ball, flattened at the foot. */
export function rock(f: Frame, [width, deep, tall]: Point, paints: Paints, roll: Random): Solid {
  const corners: Point[] = [];
  for (const [z, size, sides] of [
    [0, 0.9, 5],
    [0.5, 1, 5],
    [1, 0.5, 3],
  ] as const)
    for (const [a, o] of ring(sides, 1, 0, roll())) {
      const swell = size * roll.between(0.8, 1.05);
      corners.push([(a * swell * width) / 2, (o * swell * deep) / 2, z * tall * (z ? roll.between(0.9, 1.05) : 1)]);
    }
  return solid(f, corners, paints);
}
