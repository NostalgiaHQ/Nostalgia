// The numbers that change with every picture, in the measures the drawings use.
import type { Match } from "./match";
import { BODY, elevationOf, headingOf, type HudNumbers, isWaiting } from "./numbers";
import { lookOf } from "./target";
import type { Live } from "./view";

export const STILL: Live = {
  time: 0,
  stamina: 1,
  breath: 1,
  charge: 1,
  chargeNeed: 0,
  heat: 0,
  spread: 0,
  work: 0,
  look: 0,
  grenade: 0,
  adrenaline: 0,
  shield: 0,
  at: { x: 0, y: 0, z: 0 },
  heading: 0,
  pitch: 0,
  eyes: 40,
  fov: 90,
  hurt: null,
  mortar: null,
};

/** How long adrenaline and the shield after a start last. */
const ADRENALINE_MS = 10_000;
const SHIELD_MS = 3_000;
/** The game shows a hit so long. */
const HURT_MS = 500;
/** The height of the eyes: standing, crouching, lying. */
const EYES = { standing: 40, crouching: 16, lying: -8 };
/** cg_fov as our page starts the game with, and what the game takes in its place. */
const FOV = { own: 90, mounted: 55, tank: 75 };
const MORTAR_SIGHT = 2;

const share = (value: number): number => Math.min(1, Math.max(0, value / 1000));
const left = (end: number, time: number, whole: number): number => Math.min(1, Math.max(0, (end - time) / whole));

function fovOf(n: HudNumbers, own: number): number {
  if (n.zoom && n.zoomValue > 0) return n.zoomValue / 10;
  if (n.entityFlags & BODY.tank) return FOV.tank;
  return n.mounted ? FOV.mounted : own;
}

/** `fov`: how wide the player has set the view (cg_fov). */
export function liveView({ numbers: n }: Match, fov: number = FOV.own): Live {
  if (!n) return STILL;
  const eyes =
    n.entityFlags & BODY.prone ? EYES.lying : n.entityFlags & BODY.crouching ? EYES.crouching : EYES.standing;
  return {
    time: n.time,
    stamina: share(n.stamina),
    breath: share(n.breath),
    charge: share(n.charge),
    chargeNeed: share(n.chargeCost),
    heat: share(n.heat),
    spread: share(n.spread),
    work: share(n.hintValue),
    look: lookOf(n),
    grenade: Math.max(0, n.grenadeLeft),
    adrenaline: left(n.adrenalineEnd, n.time, ADRENALINE_MS),
    shield: isWaiting(n) ? 0 : left(n.shieldEnd, n.time, SHIELD_MS),
    at: { x: n.x, y: n.y, z: n.z },
    heading: headingOf(n.yaw),
    pitch: -n.pitch / 10,
    eyes,
    fov: fovOf(n, fov),
    hurt:
      n.damageEnd > n.time
        ? { angle: n.damageAngle < 0 ? null : n.damageAngle / 10, share: left(n.damageEnd, n.time, HURT_MS) }
        : null,
    mortar: n.crosshairShown === MORTAR_SIGHT ? { heading: headingOf(n.aimYaw), up: elevationOf(n.aimPitch) } : null,
  };
}
