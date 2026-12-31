// The shapes of a gauge (design/openarena-hud.html, A Dials), in a picture of 120 by 120: a scale from the lower left over the top
// to the lower right. Pure, so it is unit tested.
import type { Weapon } from "../../quake3/hud/names";

export const CENTRE = 60;
const SWEEP = 135;

/** The angle of a share of the scale, 0 to 1: 0 points up, and it goes clockwise. */
export const turn = (share: number): number => -SWEEP + 2 * SWEEP * Math.max(0, Math.min(1, share));

/** A point `radius` from the middle. */
export function point(radius: number, angle: number): readonly [x: number, y: number] {
  const at = (angle * Math.PI) / 180;
  return [CENTRE + radius * Math.sin(at), CENTRE - radius * Math.cos(at)];
}
const at = (radius: number, angle: number) =>
  point(radius, angle)
    .map((n) => n.toFixed(2))
    .join(" ");

/** The path of the scale from its start to `share`. */
export function arc(radius: number, share: number): string {
  const end = turn(share);
  return `M${at(radius, -SWEEP)}A${radius} ${radius} 0 ${end + SWEEP > 180 ? 1 : 0} 1 ${at(radius, end)}`;
}

/** A mark across the scale at `share`, from one distance from the middle to another. */
export const mark = (share: number, from: number, to: number): string =>
  `M${at(from, turn(share))}L${at(to, turn(share))}`;

/** Health and armour may go to 200. */
export const FULL_HEALTH = 200;

/** How many shots fill the gauge: about what a player carries in a match, and in Elimination what each round starts with. */
const FULL: Readonly<Record<Weapon, readonly [match: number, round: number]>> = {
  gauntlet: [1, 1],
  machinegun: [100, 500],
  shotgun: [20, 500],
  grenade: [20, 100],
  rocket: [20, 50],
  lightning: [100, 300],
  railgun: [20, 20],
  plasma: [100, 200],
  bfg: [40, 40],
  hook: [1, 1],
  nailgun: [40, 40],
  mines: [10, 10],
  chaingun: [200, 200],
};
/** How full the gauge of `weapon` is; one that never runs out is always full. */
export const loaded = (weapon: Weapon, ammo: number, rounds: boolean): number =>
  ammo < 0 ? 1 : Math.min(1, ammo / FULL[weapon][rounds ? 1 : 0]);
