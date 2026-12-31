// Every place a player can get to from the map's starts, on foot: walking, jumping, dropping, climbing and swimming.
// It errs on the side of too many places: falls don't hurt, and doors and glass are both shut (to stand on) and open.
import { type Box, type Collision, inBox } from "./collision";
import type { Vec3 } from "../vector";

/** How far apart the places looked at are, in game units. */
const STEP = 32;
/** The highest a crouched jump takes a player's feet: 45 for the jump and 18 for the crouch. */
const JUMP = 62;
/** A running jump: units a second forward and up, and what gravity takes off. */
const RUN = 250;
const RISE = 300;
const GRAVITY = 800;
/** From a player's centre to their feet, and from their centre to their eyes. */
export const FEET = 36;
export const EYES = 17;

const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
const SLANT = Math.SQRT1_2;
const DIRECTIONS = [...SIDES, [SLANT, SLANT], [-SLANT, SLANT], [SLANT, -SLANT], [-SLANT, -SLANT]] as const;

/** Where players start, as the map's entities say. */
export const starts = (entities: readonly Record<string, string>[]): Vec3[] =>
  entities
    .filter((entity) => /^info_player_(start|deathmatch|allies|axis)$/.test(entity.classname ?? "") && entity.origin)
    .map((entity) => {
      const [x = 0, y = 0, z = 0] = entity.origin!.trim().split(/\s+/).map(Number);
      return [x, y, z];
    });

/** The centres of a standing player at every place they can stand or climb, one for every 32 units. */
export function reachable(map: Collision, from: readonly Vec3[]): Vec3[] {
  const all = new Map<string, Vec3>();
  for (const open of [false, true]) for (const [key, place] of flood(map, from, open)) all.set(key, place);
  return [...all.values()];
}

const climbing = (climbs: readonly Box[], p: Vec3) => climbs.some((box) => inBox(p, box, [STEP + 2, STEP + 2, 40]));

function flood(map: Collision, from: readonly Vec3[], open: boolean): Map<string, Vec3> {
  const floor = map.mins[2];
  const stuck = (x: number, y: number, z: number) => map.stuck([x, y, z], open);
  const seen = new Map<string, Vec3>();
  const queue: Vec3[] = [];
  const land = (x: number, y: number, z: number) => {
    while (z > floor && !stuck(x, y, z - 8)) z -= 8;
    while (z > floor && !stuck(x, y, z - 1)) z -= 1;
    return z;
  };
  const add = (x: number, y: number, z: number, settle = true) => {
    if (settle) z = land(x, y, z);
    if (z <= floor + 8) return;
    const key = `${x},${y},${Math.round(z / 24)}`;
    if (seen.has(key)) return;
    const place: Vec3 = [x, y, z];
    seen.set(key, place);
    queue.push(place);
  };
  const snap = (value: number) => Math.round(value / STEP) * STEP;
  for (const [x, y, z] of from) {
    const up = [0, 4, 12, 24, 40].find((h) => !stuck(snap(x), snap(y), z + h));
    if (up !== undefined) add(snap(x), snap(y), z + up);
  }
  /** Over a gap: a running jump, to the first thing it lands on. */
  const leap = (x: number, y: number, z: number, dx: number, dy: number) => {
    let [px, py, pz] = [x, y, z];
    for (let t = 0.05; t < 2; t += 0.05) {
      const next: Vec3 = [x + dx * RUN * t, y + dy * RUN * t, z + RISE * t - (GRAVITY * t * t) / 2];
      if (stuck(...next)) break;
      [px, py, pz] = next;
    }
    for (const [sx, sy] of [
      [snap(px), snap(py)],
      [snap(px + dx * 24), snap(py + dy * 24)],
    ] as const) {
      if (!stuck(sx, sy, pz + 4)) add(sx, sy, pz + 4);
    }
  };
  while (queue.length) {
    const [x, y, z] = queue.pop()!;
    let head = 0;
    while (head < JUMP && !stuck(x, y, z + head + 6)) head += 6;
    if (climbing(map.climbs, [x, y, z]) && !stuck(x, y, z + 24)) add(x, y, z + 24, false);
    let ledge = false;
    for (const [sx, sy] of SIDES) {
      for (let h = 0; h <= head; h += 6) {
        if ([8, 16, 24, 32].some((k) => stuck(x + sx * k, y + sy * k, z + h))) continue;
        if (h === 0 && !stuck(x + sx * STEP, y + sy * STEP, z - 20)) ledge = true;
        add(x + sx * STEP, y + sy * STEP, z + h);
        break;
      }
    }
    if (ledge && stuck(x, y, z - 2)) for (const [dx, dy] of DIRECTIONS) leap(x, y, z, dx, dy);
  }
  return seen;
}
