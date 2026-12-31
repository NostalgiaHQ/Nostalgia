// Day of Defeat's radar (the owner's picks of 2026-12-31): round or square, turning so that what we face is up, over the
// map from above. A point too far to be on it stands on its rim, on its own side of us, with a tip towards it. Everything
// is counted from the radar's middle in the HUD's designed pixels, right and down. Pure, so it is unit tested.
import type { RadarShape } from "../setup/radarStyle";
import type { MapView, Spot } from "./client";
import { facing, SHEET_ASPECT, WORLD } from "./overview";

/** Large's side; the sizes are shares of it (setup/radarStyle). */
export const FRONT_RADAR_SIDE = 220;
/** Phones have room for one this big, whatever the player's size. */
export const FRONT_RADAR_SMALL = 132;
/** The compass ring's width: signs on the rim stand on the middle of it. */
export const FRONT_RING = 10;
/** A sign's width with a little air, which keeps those on the rim apart. */
const SIGN = 19;

/** Game units from the middle to the side, in the order L goes through them. */
export const REACHES = [1500, 3000, 750] as const;
export type Reach = (typeof REACHES)[number];
export const nextReach = (reach: Reach): Reach => REACHES[(REACHES.indexOf(reach) + 1) % REACHES.length]!;

type Picture = MapView["picture"];
export type Offset = { x: number; y: number };

/** How far to turn the map's picture so that what we face is up, in degrees clockwise. */
export const radarTurn = (picture: Picture, yaw: number): number => -facing(picture, yaw);

/** Where a spot is from us on a radar `side` wide that reaches `reach` units. */
export function fromUs(picture: Picture, us: Spot, spot: Pick<Spot, "x" | "y">, side: number, reach: number): Offset {
  const [dx, dy] = [spot.x - us.x, spot.y - us.y];
  const [right, down] = picture.rotated ? [dx, -dy] : [-dy, -dx];
  const turn = (radarTurn(picture, us.yaw) * Math.PI) / 180;
  const scale = side / 2 / reach;
  return {
    x: (right * Math.cos(turn) - down * Math.sin(turn)) * scale,
    y: (right * Math.sin(turn) + down * Math.cos(turn)) * scale,
  };
}

/** How the picture lies under the radar: its size, and the transform from the radar's top left corner. */
export function sheetUnder(picture: Picture, us: Spot, side: number, reach: number) {
  const scale = side / 2 / reach;
  const width = (WORLD / (picture.zoom || 1)) * scale;
  const height = width / SHEET_ASPECT;
  const [right, down] = picture.rotated ? [us.x - picture.x, picture.y - us.y] : [picture.y - us.y, picture.x - us.x];
  return {
    width,
    height,
    turn: radarTurn(picture, us.yaw),
    x: -(width / 2 + right * scale),
    y: -(height / 2 + down * scale),
  };
}

/** How far a spot is from the middle as the shape measures it: its rim is at one distance all round. */
export const outTo = ({ x, y }: Offset, shape: RadarShape): number =>
  shape === "round" ? Math.hypot(x, y) : Math.max(Math.abs(x), Math.abs(y));

/** The way to a spot, in degrees clockwise from up. */
const bearing = ({ x, y }: Offset): number => (Math.atan2(x, -y) * 180) / Math.PI;

export type OnRadar = Offset & {
  /** Where its tip points, in degrees clockwise from up; undefined for a spot on the radar itself. */
  tip?: number;
};

/**
 * Where each point's sign stands: on its spot, or on the rim if that is farther. Signs on the rim that would cover each
 * other make room, those in the same direction side by side, each with its tip still towards its own point.
 */
export function placeSigns(spots: readonly Offset[], side: number, shape: RadarShape): OnRadar[] {
  const rim = side / 2 - FRONT_RING / 2;
  const placed: OnRadar[] = spots.map((spot) => ({ ...spot }));
  const off = spots.flatMap((spot, i) => (outTo(spot, shape) > rim ? [{ i, at: bearing(spot) }] : []));
  const stands = apart(
    off.map(({ at }) => at),
    (SIGN / rim) * (180 / Math.PI),
  );
  off.forEach(({ i, at }, k) => {
    const angle = (stands[k]! * Math.PI) / 180;
    const way = { x: Math.sin(angle), y: -Math.cos(angle) };
    const far = rim / outTo(way, shape);
    placed[i] = { x: way.x * far, y: way.y * far, tip: at };
  });
  return placed;
}

/**
 * The angles nearest to `angles`, in degrees, that are `gap` apart all round. Neighbours that are too close become a
 * group, evenly spread around the middle of where its members belong.
 */
export function apart(angles: readonly number[], gap: number): number[] {
  if (angles.length < 2) return [...angles];
  const order = angles.map((_, i) => i).sort((a, b) => angles[a]! - angles[b]!);
  // The circle is cut where it is emptiest, so no group lies across the cut.
  const after = (k: number) => (angles[order[(k + 1) % order.length]!]! - angles[order[k]!]! + 360) % 360;
  let cut = 0;
  for (let k = 1; k < order.length; k++) if (after(k) > after(cut)) cut = k;
  const start = angles[order[(cut + 1) % order.length]!]!;
  const line = order.map((_, k) => order[(cut + 1 + k) % order.length]!);
  const groups: { members: number[]; sum: number }[] = [];
  const first = ({ members, sum }: (typeof groups)[number]) => sum / members.length - ((members.length - 1) * gap) / 2;
  for (const i of line) {
    let group = { members: [i], sum: (angles[i]! - start + 360) % 360 };
    for (let before = groups.at(-1); before; before = groups.at(-1)) {
      if (first(before) + before.members.length * gap <= first(group)) break;
      groups.pop();
      group = { members: [...before.members, ...group.members], sum: before.sum + group.sum };
    }
    groups.push(group);
  }
  const placed = [...angles];
  for (const group of groups) group.members.forEach((i, k) => (placed[i] = start + first(group) + k * gap));
  return placed;
}

/** Teammates and grenades show on the radar alone: whether a spot is inside its rim. */
export const within = (spot: Offset, side: number, shape: RadarShape): boolean =>
  outTo(spot, shape) <= side / 2 - FRONT_RING;
