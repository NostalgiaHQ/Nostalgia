// What a Quake III Arena map stops: where a standing player fits, and what blocks a line of sight. Brushes stop both, and
// so do curved surfaces and models for the eye. Places are as ../adverts/reach.ts has them: 36 units over the feet.
import { type Box, type Collision, inBox } from "../adverts/collision";
import { FEET } from "../adverts/reach";
import { cross, dot, type Vec3 } from "../vector";
import { type Brush, CONTENTS, type Quake3Map, type Triangle } from "./bsp";

/** A standing player: half as wide as the game has it, and from the feet to the top of the head. */
const HALF = 15;
const TALL = 56;
/** From a place to the middle of the player there. */
const MIDDLE = TALL / 2 - FEET;

/** How near a sign may come to a curved surface or a model. */
const APART = 6;

/** Moving parts that let a player through some of the time. */
const OPENS = /^func_door/;
/** Things with a shape that a player doesn't see. */
const UNSEEN = /^(trigger_|target_|info_)/;

/** Every point at least this far behind a brush's sides is inside it: `reach` is how far the player extends each way. */
const inside = (brush: Brush, p: Vec3, reach: Vec3): boolean =>
  brush.sides.every(
    ({ normal, distance }) =>
      dot(normal, p) - distance <
      Math.abs(normal[0]) * reach[0] + Math.abs(normal[1]) * reach[1] + Math.abs(normal[2]) * reach[2] - 0.01,
  );

/** The line from `a` to `b` goes through the brush. */
function through(brush: Brush, a: Vec3, b: Vec3): boolean {
  let [enter, leave] = [0, 1];
  for (const { normal, distance } of brush.sides) {
    const [from, to] = [dot(normal, a) - distance, dot(normal, b) - distance];
    if (from >= 0 && to >= 0) return false;
    if (from < 0 && to < 0) continue;
    const t = from / (from - to);
    if (from >= 0) enter = Math.max(enter, t);
    else leave = Math.min(leave, t);
    if (enter >= leave) return false;
  }
  return brush.sides.length > 0;
}

const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** The line from `a` to `b` crosses the triangle, from either side. */
export function crosses([p, q, r]: Triangle, a: Vec3, b: Vec3): boolean {
  const [along, one, two] = [minus(b, a), minus(q.at, p.at), minus(r.at, p.at)];
  const h = cross(along, two);
  const size = dot(one, h);
  if (Math.abs(size) < 1e-9) return false;
  const from = minus(a, p.at);
  const u = dot(from, h) / size;
  if (u < 0 || u > 1) return false;
  const k = cross(from, one);
  const v = dot(along, k) / size;
  if (v < 0 || u + v > 1) return false;
  const t = dot(two, k) / size;
  return t > 0 && t < 1;
}

/** One by one: a large map has more points than a function takes arguments. */
const most = (points: readonly Vec3[], of: (a: number, b: number) => number): Vec3 =>
  points.reduce((a, b) => [of(a[0], b[0]), of(a[1], b[1]), of(a[2], b[2])]);
const boxOf = (points: readonly Vec3[]): Box => ({ mins: most(points, Math.min), maxs: most(points, Math.max) });

type Shaped = { triangle: Triangle; box: Box };
/** Triangles in halves of halves, each with the box around it, so that a search leaves most of them out at once. */
type Branch = { box: Box; halves?: readonly [Branch, Branch]; shapes?: Shaped[] };

/** The most triangles that are looked at one by one. */
const FEW = 8;

function branch(shapes: Shaped[]): Branch {
  const box = boxOf(shapes.flatMap((shape) => [shape.box.mins, shape.box.maxs]));
  if (shapes.length <= FEW) return { box, shapes };
  const sizes = [0, 1, 2].map((k) => box.maxs[k]! - box.mins[k]!);
  const longest = sizes.indexOf(Math.max(...sizes));
  const sorted = shapes.toSorted((a, b) => a.box.mins[longest]! - b.box.mins[longest]!);
  const half = sorted.length >> 1;
  return { box, halves: [branch(sorted.slice(0, half)), branch(sorted.slice(half))] };
}

/** The line from `a` to `b` goes through the box. */
function meets({ mins, maxs }: Box, a: Vec3, b: Vec3): boolean {
  let [enter, leave] = [0, 1];
  for (let k = 0; k < 3; k++) {
    const [from, way] = [a[k]!, b[k]! - a[k]!];
    if (Math.abs(way) < 1e-9) {
      if (from < mins[k]! || from > maxs[k]!) return false;
      continue;
    }
    const [one, two] = [(mins[k]! - from) / way, (maxs[k]! - from) / way];
    enter = Math.max(enter, Math.min(one, two));
    leave = Math.min(leave, Math.max(one, two));
    if (enter > leave) return false;
  }
  return true;
}

const some = (at: Branch, box: (box: Box) => boolean, shape: (shape: Shaped) => boolean): boolean =>
  box(at.box) && (at.halves ? at.halves.some((half) => some(half, box, shape)) : at.shapes!.some(shape));

/** What is near a point, and what a line hits, of all the triangles. */
function shapesOf(triangles: readonly Triangle[]) {
  if (!triangles.length) return { near: () => false, blocks: () => false };
  const root = branch(triangles.map((triangle) => ({ triangle, box: boxOf(triangle.map((corner) => corner.at)) })));
  return {
    near: (p: Vec3) =>
      some(
        root,
        (box) => inBox(p, box, APART),
        ({ box }) => inBox(p, box, APART),
      ),
    blocks: (a: Vec3, b: Vec3) =>
      some(
        root,
        (box) => meets(box, a, b),
        ({ triangle }) => crosses(triangle, a, b),
      ),
  };
}

export function quake3Collision(map: Quake3Map): Collision {
  const shapes = shapesOf(map.shaped.flatMap((surface) => surface.triangles));
  const side = (plane: number, p: Vec3) => dot(map.planes[plane]!.normal, p) - map.planes[plane]!.distance;

  /** Whether some brush in the leafs the box around `p` touches passes the test. */
  const touching = (p: Vec3, reach: Vec3, test: (brush: Brush) => boolean, node = 0): boolean => {
    while (node >= 0) {
      const { plane, front, back } = map.nodes[node]!;
      const { normal } = map.planes[plane]!;
      const out =
        Math.abs(normal[0]) * reach[0] + Math.abs(normal[1]) * reach[1] + Math.abs(normal[2]) * reach[2] + 0.1;
      const distance = side(plane, p);
      if (distance > out) node = front;
      else if (distance < -out) node = back;
      else {
        if (touching(p, reach, test, front)) return true;
        node = back;
      }
    }
    return (map.leafs[-1 - node] ?? []).some((index) => test(map.brushes[index]!));
  };
  /** The same for the leafs a line goes through. */
  const along = (a: Vec3, b: Vec3, test: (brush: Brush) => boolean, node = 0): boolean => {
    while (node >= 0) {
      const { plane, front, back } = map.nodes[node]!;
      const [from, to] = [side(plane, a), side(plane, b)];
      if (from > 0.1 && to > 0.1) node = front;
      else if (from < -0.1 && to < -0.1) node = back;
      else {
        if (along(a, b, test, front)) return true;
        node = back;
      }
    }
    return (map.leafs[-1 - node] ?? []).some((index) => test(map.brushes[index]!));
  };

  const parts: Box[] = [];
  const doors: Brush[] = [];
  const still: Brush[] = [];
  for (const thing of map.entities) {
    const model = map.models[Number(/^\*(\d+)$/.exec(thing.model ?? "")?.[1] ?? 0)];
    const name = thing.classname ?? "";
    if (!model || model === map.models[0] || UNSEEN.test(name)) continue;
    parts.push({ mins: model.mins, maxs: model.maxs });
    const own = map.brushes.slice(model.firstBrush, model.firstBrush + model.brushes);
    (OPENS.test(name) ? doors : still).push(...own);
  }

  const stops = CONTENTS.solid | CONTENTS.playerClip;
  const player: Vec3 = [HALF, HALF, TALL / 2];
  const none: Vec3 = [0, 0, 0];
  const solid = (brush: Brush) => (brush.contents & CONTENTS.solid) !== 0;
  const opaque = (brush: Brush) => solid(brush) && !(brush.contents & CONTENTS.translucent);
  return {
    mins: map.mins,
    maxs: map.maxs,
    parts,
    climbs: [],
    stuck: (place, open = false) => {
      const p: Vec3 = [place[0], place[1], place[2] + MIDDLE];
      const hit = (brush: Brush) => (brush.contents & stops) !== 0 && inside(brush, p, player);
      return touching(p, player, hit) || still.some(hit) || (!open && doors.some(hit));
    },
    clear: (p) => !touching(p, none, (brush) => solid(brush) && inside(brush, p, none)) && !shapes.near(p),
    sees: (a, b) => {
      const hit = (brush: Brush) => opaque(brush) && through(brush, a, b);
      return !along(a, b, hit) && !still.some(hit) && !shapes.blocks(a, b);
    },
  };
}
