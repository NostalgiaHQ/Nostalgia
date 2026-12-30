// The flat upright walls of a map with room for a poster: whole, of ordinary textures, and with nothing in front.
import { REPAINTS } from "@nostalgia/content";
import type { Face } from "../level";
import { dot, type Vec3 } from "../vector";
import { type Collision, inBox } from "./collision";

/** A poster's frame, as spots.ini has it: the centre on the wall, the way it faces in degrees, and its size. */
export type Frame = { centre: Vec3; yaw: number; width: number; height: number };

/** The cells a wall is looked at in, in game units, and the clear wall left round a frame. */
const CELL = 8;
const MARGIN = 16;
/** The most wall between a door and a poster hung over it. */
const ABOVE = 72;
/** Posters tried, widest first; all twice as wide as they are high, like Nostalgia's own. */
export const WIDTHS = [256, 224, 192, 160, 128] as const;

/** Textures a poster would cover the meaning of, or that aren't a wall at all. */
const NOT_A_WALL =
  /^[!*{+]|^(sky|aaatrigger|clip|origin|null|hint|skip|black)|glass|window|wndw|wndow|win\d|_win|door|dr\d|gate|sign|light|lite|lamp|fence|grate|vent|crate|box|water|lava|poster|paint|mural|graf|arrow|bomb|site|screen|monitor|ladder|curtain|vehicle|truck|train|car\d/;

export const plainWall = (texture: string): boolean => !NOT_A_WALL.test(texture.replace(/^-\d/, ""));

/** The way along a wall for someone looking at it, from left to right. */
export const along = (yaw: number): Vec3 => [-Math.sin((yaw * Math.PI) / 180), Math.cos((yaw * Math.PI) / 180), 0];
export const facing = (yaw: number): Vec3 => [Math.cos((yaw * Math.PI) / 180), Math.sin((yaw * Math.PI) / 180), 0];

/** A point of a frame: `across` and `up` from its centre, -1 to 1, and `out` units off the wall. */
export function framePoint({ centre, yaw, width, height }: Frame, across: number, up: number, out: number): Vec3 {
  const [right, n] = [along(yaw), facing(yaw)];
  const a = (across * width) / 2;
  return [centre[0] + right[0] * a + n[0] * out, centre[1] + right[1] * a + n[1] * out, centre[2] + (up * height) / 2];
}

export type Wall = {
  yaw: number;
  /** Where the wall's plane is along the way it faces. */
  distance: number;
  /** The wall's cells, from its lowest left one: 0 for a gap, else the texture's number and one. */
  left: number;
  bottom: number;
  columns: number;
  rows: number;
  cells: Uint16Array;
  textures: string[];
  /** Where the map hangs pictures of its own on this wall: [left, bottom, right, top]. */
  signs: Rect[];
};

type Rect = readonly [left: number, bottom: number, right: number, top: number];

/** The clear wall left between a poster and a picture of the map's own. */
const APART = 96;
/** A texture on no more than this many walls, no bigger than this, is a picture: a sign, a banner, a mural. */
const SIGN = { walls: 2, width: 640, height: 256 };

function inside(polygon: readonly (readonly [number, number])[], x: number, y: number): boolean {
  let [some, none] = [false, false];
  for (let i = 0; i < polygon.length; i++) {
    const [ax, ay] = polygon[i]!;
    const [bx, by] = polygon[(i + 1) % polygon.length]!;
    const turn = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (turn > 0.01) some = true;
    if (turn < -0.01) none = true;
  }
  return !(some && none);
}

/** What of a face says where a wall is. */
export type WallFace = Pick<Face, "points" | "normal" | "texture">;

/** The wall players see where the map's maker painted an advertisement (packages/content, repaint.ts). */
const asSeen = (face: WallFace): WallFace => {
  const repaint = REPAINTS.find(({ texture }) => texture === face.texture);
  return repaint ? { ...face, texture: repaint.wall } : face;
};

/** The faces that make one flat wall, put together: the compiler cuts walls up. */
export function walls(level: readonly WallFace[]): Wall[] {
  const faces = level.map(asSeen);
  const groups = new Map<string, WallFace[]>();
  for (const face of faces) {
    if (Math.abs(face.normal[2]) > 0.01) continue;
    const yaw = (Math.atan2(face.normal[1], face.normal[0]) * 180) / Math.PI;
    const key = `${Math.round(yaw * 20)},${Math.round(dot(face.points[0]!, face.normal) * 4)}`;
    const group = groups.get(key);
    if (group) group.push(face);
    else groups.set(key, [face]);
  }
  const used = new Map<string, number>();
  for (const group of groups.values()) {
    for (const texture of new Set(group.map((face) => face.texture))) used.set(texture, (used.get(texture) ?? 0) + 1);
  }
  const out: Wall[] = [];
  for (const group of groups.values()) {
    const { normal, points } = group[0]!;
    const yaw = Math.round(((Math.atan2(normal[1], normal[0]) * 180) / Math.PI) * 100) / 100;
    const right = along(yaw);
    const flat = group.map((face) => face.points.map((p) => [dot(p, right), p[2]] as const));
    const us = flat.flat().map((p) => p[0]);
    const vs = flat.flat().map((p) => p[1]);
    const left = Math.floor(Math.min(...us) / CELL) * CELL;
    const bottom = Math.floor(Math.min(...vs) / CELL) * CELL;
    const columns = Math.ceil((Math.max(...us) - left) / CELL);
    const rows = Math.ceil((Math.max(...vs) - bottom) / CELL);
    if (columns * CELL < 128 + MARGIN || rows * CELL < 64 + MARGIN) continue;
    const cells = new Uint16Array(columns * rows);
    const textures: string[] = [];
    group.forEach((face, i) => {
      if (!plainWall(face.texture)) return;
      if (!textures.includes(face.texture)) textures.push(face.texture);
      const value = textures.indexOf(face.texture) + 1;
      const polygon = flat[i]!;
      const [u0, u1] = [Math.min(...polygon.map((p) => p[0])), Math.max(...polygon.map((p) => p[0]))];
      const [v0, v1] = [Math.min(...polygon.map((p) => p[1])), Math.max(...polygon.map((p) => p[1]))];
      for (let r = Math.max(0, Math.floor((v0 - bottom) / CELL)); r < rows && bottom + r * CELL < v1; r++) {
        for (let c = Math.max(0, Math.floor((u0 - left) / CELL)); c < columns && left + c * CELL < u1; c++) {
          if (inside(polygon, left + (c + 0.5) * CELL, bottom + (r + 0.5) * CELL)) cells[r * columns + c] = value;
        }
      }
    });
    const signs: Rect[] = [];
    for (const texture of new Set(group.map((face) => face.texture))) {
      if (used.get(texture)! > SIGN.walls) continue;
      const area = flat.filter((_, i) => group[i]!.texture === texture).flat();
      const [across, up] = [area.map((p) => p[0]), area.map((p) => p[1])];
      const rect: Rect = [Math.min(...across), Math.min(...up), Math.max(...across), Math.max(...up)];
      // A texture that covers the whole wall is the wall.
      const small = rect[2] - rect[0] <= SIGN.width && rect[3] - rect[1] <= SIGN.height;
      if (small && (rect[2] - rect[0]) * (rect[3] - rect[1]) < (columns * rows * CELL * CELL) / 2) signs.push(rect);
    }
    out.push({ yaw, distance: dot(points[0]!, normal), left, bottom, columns, rows, cells, textures, signs });
  }
  return out;
}

export type Candidate = Frame & {
  /** How many textures the frame lies over: one looks best. */
  textures: number;
  /** In the middle of something: over a door, an arch or a window, or of the wall itself. */
  middle: "opening" | "wall" | "none";
};

/** A door, an arch or a window in a wall: from its left to its right, and where the wall above it starts, in cells. */
type Opening = { left: number; right: number; top: number };

/** How wide an opening is, and how far down from the wall above it is looked for, in game units. */
const OPENING = { least: 64, most: 400, below: 256 };

/** What is open under a stretch of wall. A door in a corner has no wall beside it, so only the wall above counts. */
function openings({ cells, columns, rows }: Wall): Opening[] {
  const found: Opening[] = [];
  /** The row where the wall over this gap starts, or -1. */
  const lintel = (c: number, r: number) => {
    if (cells[r * columns + c]) return -1;
    for (let up = r + 1; up < Math.min(rows, r + OPENING.below / CELL); up++) if (cells[up * columns + c]) return up;
    return -1;
  };
  // From the ground up, so that a whole arch is found before the narrower rows of its curve.
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      if (lintel(c, r) < 0) continue;
      const left = c;
      while (c < columns && lintel(c, r) >= 0) c++;
      const width = (c - left) * CELL;
      if (width < OPENING.least || width > OPENING.most) continue;
      const top = lintel(Math.floor((left + c) / 2), r);
      if (top - r < 4 || found.some((other) => left >= other.left && c <= other.right && top <= other.top + 1))
        continue;
      found.push({ left, right: c, top });
    }
  }
  return found;
}

/** The frames that fit on a wall, `step` units apart, each with wall all round it and nothing in front of it. */
export function frames(wall: Wall, map: Collision, step = 32): Candidate[] {
  const { columns, rows, cells } = wall;
  // How many of the cells below and left of each are wall, so a frame is checked at once.
  const sums = new Uint32Array((columns + 1) * (rows + 1));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      sums[(r + 1) * (columns + 1) + c + 1] =
        (cells[r * columns + c] ? 1 : 0) +
        sums[r * (columns + 1) + c + 1]! +
        sums[(r + 1) * (columns + 1) + c]! -
        sums[r * (columns + 1) + c]!;
    }
  }
  const sum = (c: number, r: number) => sums[r * (columns + 1) + c]!;
  const filled = (c: number, r: number, w: number, h: number) => {
    const count = sum(c + w, r + h) - sum(c + w, r) - sum(c, r + h) + sum(c, r);
    return count === w * h;
  };
  const [right, n] = [along(wall.yaw), facing(wall.yaw)];
  const out: Candidate[] = [];
  /** Adds the frame of this width with its middle at column `x` and row `y`, if it may hang there. */
  const add = (x: number, y: number, width: number, middle: Candidate["middle"]): boolean => {
    const [w, h] = [(width / 2 + MARGIN) / CELL, (width / 4 + MARGIN) / CELL];
    const [c0, r0, c1, r1] = [Math.floor(x - w), Math.floor(y - h), Math.ceil(x + w), Math.ceil(y + h)];
    if (c0 < 0 || r0 < 0 || c1 > columns || r1 > rows || !filled(c0, r0, c1 - c0, r1 - r0)) return false;
    const [u, v] = [wall.left + x * CELL, wall.bottom + y * CELL];
    const beside = wall.signs.some(
      ([left, bottom, across, up]) =>
        u + width / 2 + APART > left &&
        u - width / 2 - APART < across &&
        v + width / 4 + APART > bottom &&
        v - width / 4 - APART < up,
    );
    if (beside) return false;
    const centre: Vec3 = [right[0] * u + n[0] * wall.distance, right[1] * u + n[1] * wall.distance, v];
    const frame = { centre, yaw: wall.yaw, width, height: width / 2 };
    if (!inFront(frame, map)) return false;
    const kinds = new Set<number>();
    for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) kinds.add(cells[r * columns + c]!);
    out.push({ ...frame, textures: kinds.size, middle });
    return true;
  };
  for (const { left, right: end, top } of openings(wall)) {
    const middle = (left + end) / 2;
    let above = top;
    while (above < rows && cells[above * columns + Math.floor(middle)]) above++;
    for (const width of WIDTHS) {
      // Halfway between the opening and the top of the wall, but no farther off than it needs to look part of the door.
      const half = width / 4 / CELL;
      const highest = top + ABOVE / CELL + half;
      add(middle, Math.min((top + above) / 2, highest), width, "opening");
    }
  }
  const hop = step / CELL;
  for (const width of WIDTHS) {
    const w = Math.ceil((width + MARGIN * 2) / CELL);
    const h = Math.ceil((width / 2 + MARGIN * 2) / CELL);
    for (let r = 0; r + h <= rows; r += 2) {
      for (let c = 0; c + w <= columns; c += 1) {
        if (!filled(c, r, w, h)) continue;
        // Of a run of places side by side: the middle one, and on a long wall one every `step` either way.
        let end = c;
        while (end + 1 + w <= columns && filled(end + 1, r, w, h)) end++;
        const middle = (c + end) / 2;
        for (let k = -Math.floor((middle - c) / hop); middle + k * hop <= end; k++) {
          add(middle + k * hop + w / 2, r + h / 2, width, k === 0 ? "wall" : "none");
        }
        c = end;
      }
    }
  }
  return out;
}

/** Whether the air in front of a frame is clear, and it touches no door, glass or other part of the map. */
function inFront(frame: Frame, map: Collision): boolean {
  const grid = [-1.1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1.1];
  for (const out of [2, 8, 24]) {
    for (const across of grid) {
      for (const up of grid) {
        const point = framePoint(frame, across, up, out);
        if (!map.clear(point) || map.parts.some((box) => inBox(point, box, 4))) return false;
      }
    }
  }
  return true;
}
