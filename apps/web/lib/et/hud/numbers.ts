// The player's numbers as our engine tells them once a picture (onHud): by name, and in the page's own measures.
// The meaning of each is told where they are made: web/hud.c in our fork of ET: Legacy.

/** In the engine's order. */
export const HUD_NAMES = [
  "version",
  "time",
  "self",
  "client",
  "moveType",
  "moveFlags",
  "entityFlags",
  "team",
  "class",
  "health",
  "maxHealth",
  "xp",
  "livesLeft",
  "spawnCount",
  "reviveCount",
  "stamina",
  "breath",
  "charge",
  "chargeCost",
  "weapon",
  "picked",
  "weaponState",
  "clip",
  "reserve",
  "akimboClip",
  "heat",
  "grenadeLeft",
  "spread",
  "weaponsLow",
  "weaponsHigh",
  "adrenalineEnd",
  "shieldEnd",
  "carries",
  "disguised",
  "disguiseClass",
  "hint",
  "hintAge",
  "hintValue",
  "zoom",
  "zoomValue",
  "mounted",
  "thirdPerson",
  "crosshairShown",
  "noShoot",
  "x",
  "y",
  "z",
  "yaw",
  "pitch",
  "layer",
  "damageEnd",
  "damageAngle",
  "mortarPitch",
  "mortarYaw",
  "mortarImpactTime",
  "targetKind",
  "targetClient",
  "targetHealth",
  "targetMax",
  "targetClass",
  "targetAge",
  "targetEntity",
  "gameState",
  "roundLeft",
  "reinfAxis",
  "reinfAllies",
  "warmupAt",
  "paused",
  "flagBits",
  "redFlags",
  "blueFlags",
  "nearObjective",
  "ping",
  "connectionLost",
  "usableLow",
  "usableHigh",
  "chargedLow",
  "chargedHigh",
  "bank",
  "clipMax",
  "nextClass",
  "mainWeapon",
  "nextWeapon",
  "secondWeapon",
  "nextSecondWeapon",
  "tapOut",
  "killer",
  "killedBy",
  "aimPitch",
  "aimYaw",
  "shotPitch",
  "shotYaw",
  "shotAt",
  "impactX",
  "impactY",
  "impactZ",
  "impactOutside",
] as const;
export type HudName = (typeof HUD_NAMES)[number];
export type HudNumbers = Readonly<Record<HudName, number>>;

const VERSION = 1;

/** The numbers by name, or null for those of an engine this page doesn't know. */
export function readHud(values: ArrayLike<number>): HudNumbers | null {
  if (values[0] !== VERSION || values.length < HUD_NAMES.length) return null;
  const numbers = {} as Record<HudName, number>;
  for (let i = 0; i < HUD_NAMES.length; i++) numbers[HUD_NAMES[i]!] = values[i]!;
  return numbers;
}

/** pmtype_t. */
export const MOVE = { normal: 0, spectator: 2, dead: 3, intermission: 5 } as const;
/** PMF_*. */
export const MOVE_FLAG = { follow: 4096, limbo: 16384 } as const;
/** EF_*. */
export const BODY = { dead: 1, ready: 8, crouching: 0x10, voted: 0x4000, tank: 0x8000, prone: 0x80000 } as const;
/** gamestate_t. */
export const GAME = { playing: 0, countdown: 1, warmup: 2, over: 3, waiting: 4, reset: 5 } as const;

export type Place = Readonly<{ x: number; y: number; z: number }>;

/** Degrees from 0 to 360. */
export const turned = (degrees: number): number => ((degrees % 360) + 360) % 360;
/** How far apart two directions are, 0 to 180. */
export const apart = (a: number, b: number): number => Math.abs(turned(a - b + 180) - 180);
/** The game's yaw, tenths of a degree counted against the clock from east, as a heading: 0 is north, 90 east. */
export const headingOf = (yaw: number): number => turned(90 - yaw / 10);
/** How steeply a mortar set up points, by where one looks (tenths of a degree, down is plus): its tube stands at 60. */
export const elevationOf = (pitch: number): number => 60 - pitch / 10;
/** Where `to` lies from `from`, as a heading. North is up on the map: y grows that way. */
export const bearing = (from: Readonly<{ x: number; y: number }>, to: Readonly<{ x: number; y: number }>): number =>
  turned((Math.atan2(to.x - from.x, to.y - from.y) * 180) / Math.PI);
/** One unit of the game is an inch. */
export const METRES = 0.0254;
export const distance = (a: Place, b: Place): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const metres = (units: number): number => Math.round(units * METRES);

/** Watches only, and is on no side. */
export const isWatcher = (n: HudNumbers): boolean => n.team === 3 || n.team === 0;
/** Waits for the reinforcements: what one sees is a mate's game. */
export const isWaiting = (n: HudNumbers): boolean => (n.moveFlags & MOVE_FLAG.limbo) !== 0;
export const isWounded = (n: HudNumbers): boolean =>
  !isWatcher(n) && !isWaiting(n) && n.client === n.self && n.health <= 0 && n.moveType !== MOVE.intermission;
export const isOver = (n: HudNumbers): boolean => n.gameState === GAME.over || n.moveType === MOVE.intermission;
