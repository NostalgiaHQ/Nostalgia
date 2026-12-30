// Which walls the posters go on: high out of reach, seen well from many of the places players get to, and apart.
import { dot, type Vec3 } from "../vector";
import type { Collision } from "./collision";
import { EYES, FEET, reachable, starts } from "./reach";
import { type Candidate, facing, type Frame, framePoint, frames, type WallFace, walls } from "./walls";

export const RULES = {
  /** From the feet of anyone near the wall to the frame's lower edge: over the head of a player at the top of a jump. */
  clearance: 140,
  /** Where a room is too low for that: over the head of a player who stands. */
  lowClearance: 96,
  /** How near the wall is "near", in game units. */
  near: 96,
  /** The smallest a frame may look to count as seen, and what already looks as good as it gets, in radians across. */
  small: 0.07,
  good: 0.28,
  /** Degrees above the eyes: up to the first a player sees it looking ahead, past the second they must look up. */
  easy: 18,
  steep: 38,
  /** The share of the places seeing one frame that may see another. */
  shared: 0.3,
  /** What a place in the middle of something is worth: posters look as if they belong there. */
  middle: { opening: 1.6, wall: 1.15, none: 1 },
  /** Reachable ground, in 64-unit squares, from which a map gets a second frame. */
  large: 1500,
} as const;

/** How many frames a map of this much ground gets. */
export const wanted = (squares: number): number => (squares >= RULES.large ? 2 : 1);

/** One place for every 64-unit square a player can stand on, in each storey. */
export function standing(places: readonly Vec3[], map: Collision, cell = 64): Vec3[] {
  const out = new Map<string, Vec3>();
  for (const place of places) {
    const key = place.map((value) => Math.floor(value / cell)).join(",");
    if (!out.has(key) && map.stuck([place[0], place[1], place[2] - 2])) out.set(key, place);
  }
  return [...out.values()];
}

/** From the highest feet near a frame's wall up to its lower edge. Infinity where no one gets near it. */
export function clearance(frame: Frame, places: readonly Vec3[]): number {
  const n = facing(frame.yaw);
  const bottom = frame.centre[2] - frame.height / 2;
  let least = Infinity;
  for (const p of places) {
    const [dx, dy] = [p[0] - frame.centre[0], p[1] - frame.centre[1]];
    const out = dx * n[0] + dy * n[1];
    const across = Math.abs(dx * -n[1] + dy * n[0]);
    if (out < -8 || out > RULES.near || across > frame.width / 2 + RULES.near) continue;
    // Above the frame is no trouble unless they stand right on it.
    if (p[2] - FEET > frame.centre[2] + frame.height / 2 + 8) continue;
    least = Math.min(least, bottom - (p[2] - FEET));
  }
  return least;
}

/** How well a player at `place` sees a frame, 0 to 1, if nothing is in the way. */
export function view(place: Vec3, frame: Frame): number {
  const eye: Vec3 = [place[0], place[1], place[2] + EYES];
  const to: Vec3 = [frame.centre[0] - eye[0], frame.centre[1] - eye[1], frame.centre[2] - eye[2]];
  const distance = Math.hypot(...to);
  const head = -dot(to, facing(frame.yaw)) / distance;
  if (head < 0.3) return 0;
  const across = (frame.width * head) / distance;
  if (across < RULES.small) return 0;
  const up = (Math.abs(Math.asin(to[2] / distance)) * 180) / Math.PI;
  if (up > RULES.steep) return 0;
  const size = Math.min(1, 0.25 + (0.75 * (across - RULES.small)) / (RULES.good - RULES.small));
  return size * Math.min(1, (RULES.steep - up) / (RULES.steep - RULES.easy));
}

/** The whole frame is in sight of the place. */
const inSight = (place: Vec3, frame: Frame, map: Collision): boolean => {
  const eye: Vec3 = [place[0], place[1], place[2] + EYES];
  return (
    [
      [0, 0],
      [-0.9, 0.9],
      [0.9, 0.9],
      [-0.9, -0.9],
      [0.9, -0.9],
    ] as const
  ).every(([across, up]) => map.sees(eye, framePoint(frame, across, up, 2)));
};

export type Choice = Candidate & {
  score: number;
  clearance: number;
  /** The places that see it, by their number in `places`, and how well. */
  seen: Map<number, number>;
};

export type Search = { choices: Choice[]; places: Vec3[]; squares: number; ranked: Choice[]; reach: Vec3[] };

const weigh = (frame: Candidate, places: readonly Vec3[], map: Collision, every: number) => {
  const seen = new Map<number, number>();
  let total = 0;
  for (let i = 0; i < places.length; i += every) {
    const value = view(places[i]!, frame);
    if (!value || !inSight(places[i]!, frame, map)) continue;
    seen.set(i, value);
    total += value;
  }
  return { seen, score: total * every * (frame.textures > 1 ? 0.25 : 1) * RULES.middle[frame.middle] };
};

/** The share of the places seeing either frame well that see both. */
export function sharing(a: Choice, b: Choice): number {
  let both = 0;
  for (const place of a.seen.keys()) if (b.seen.has(place)) both++;
  return both / Math.max(1, Math.min(a.seen.size, b.seen.size));
}

/** Up to `count` of the frames, best first, each apart from the others. */
function pick(ranked: readonly Choice[], count: number): Choice[] {
  const chosen: Choice[] = [];
  while (chosen.length < count) {
    // What a frame adds: the places that see none yet count in full, the others hardly.
    const gain = (frame: Choice) => {
      let [added, all] = [0, 1e-6];
      for (const [place, value] of frame.seen) {
        all += value;
        added += chosen.some((other) => other.seen.has(place)) ? value * 0.1 : value;
      }
      return (added * frame.score) / all;
    };
    const next = ranked
      .filter((frame) => !chosen.includes(frame) && chosen.every((other) => sharing(frame, other) <= RULES.shared))
      .map((frame) => ({ frame, gain: gain(frame) }))
      .sort((a, b) => b.gain - a.gain)[0];
    if (!next || next.gain <= 0) break;
    chosen.push(next.frame);
  }
  return chosen;
}

/** What of a map the search needs: its faces, and the things in it, for where players start. */
export type Scene = { faces: readonly WallFace[]; entities: readonly Record<string, string>[] };

/** Finds a map's frames. `count` overrides how many its size asks for. */
export function choose(level: Scene, map: Collision, count?: number): Search {
  const reach = reachable(map, starts(level.entities));
  const places = standing(reach, map);
  const squares = new Set(places.map((p) => `${Math.floor(p[0] / 64)},${Math.floor(p[1] / 64)}`)).size;
  const all = walls(level.faces)
    .flatMap((wall) => frames(wall, map))
    .map((frame) => ({ ...frame, clearance: clearance(frame, reach) }))
    .filter((frame) => frame.clearance >= RULES.lowClearance);
  const every = Math.max(1, Math.floor(places.length / 250));
  const rough = all
    .map((frame) => ({ ...frame, ...weigh(frame, places, map, every) }))
    .filter((frame) => frame.score > 0)
    .sort((a, b) => b.score - a.score);
  // The best of each stretch of wall, looked at from every place: a low one doesn't stand for a high one beside it.
  const high = (frame: { clearance: number }) => frame.clearance >= RULES.clearance;
  const kept: Choice[] = [];
  for (const frame of rough) {
    const near = kept.some(
      (other) =>
        (high(other) || !high(frame)) &&
        other.yaw === frame.yaw &&
        Math.hypot(...other.centre.map((value, k) => value - frame.centre[k]!)) < 200,
    );
    if (!near) kept.push(frame);
    if (kept.length >= 150) break;
  }
  const ranked = kept.map((frame) => ({ ...frame, ...weigh(frame, places, map, 1) })).sort((a, b) => b.score - a.score);
  // Those out of anyone's reach first. A lower one, still over people's heads, only so that a map has one.
  const goal = count ?? wanted(squares);
  const choices = pick(ranked.filter(high), goal);
  if (!choices.length) choices.push(...pick(ranked, 1));
  return { choices, places, squares, ranked, reach };
}
