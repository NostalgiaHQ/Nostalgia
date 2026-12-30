// The numbers our build of ioquake3 gives the page with each snapshot from the server (code/client/cl_web.c there).
// Pure, so it is unit tested.

import { FLAG_POWERUP, type Medal } from "./names";
import { type Side, SIDES } from "./servertext";

/** The layout this page reads. Another engine's numbers are left alone, and the game keeps its own HUD. */
export const SNAP_VERSION = 1;
const HEADER = 16;
const LIST = 16;
export const SNAP_LENGTH = HEADER + LIST * 4;

/** The game's events the HUD asks about (entity_event_t). */
export const EVENT = { pickup: 19, obituary: 60 } as const;
/** The game tells two events of one kind in a row apart by these bits. */
const EVENT_BITS = 0x300;

/** pmtype_t, as far as the HUD cares. */
export const MOVE = { spectator: 2, dead: 3, intermission: 5 } as const;
const FOLLOWING = 4096;
const TIED = 0x4000;
const SPECTATORS = 3;

export type Snap = {
  /** The server's clock, in milliseconds. */
  time: number;
  /** The player's own number, and that of whom they see through: themselves, or the one they follow. */
  self: number;
  client: number;
  move: number;
  following: boolean;
  spectating: boolean;
  /** The weapon in hand, and the one on its way there. */
  weapon: number;
  picked: number;
  /** The player under the crosshair now or in the last second, or null. */
  target: number | null;
  /** The player's own latest events, with their count since they joined. */
  events: { count: number; last: readonly { event: number; parm: number }[] };
  health: number;
  armour: number;
  holdable: number;
  /** The weapons carried, a bit for each. */
  weapons: number;
  score: number;
  /** From 1. */
  place: number;
  tied: boolean;
  medals: Readonly<Record<Medal, number>>;
  /** The flag they have, in Capture the Flag. */
  flag: Side | null;
  /** When each power-up runs out on the server's clock, by its number; 0 without it. */
  powerups: readonly number[];
  /** Shots left by weapon number; -1 where they never run out. */
  ammo: readonly number[];
};

/** Reads the engine's numbers, or null when they aren't in the layout this page knows. `values` isn't kept. */
export function readSnap(values: Int32Array): Snap | null {
  if (values.length < SNAP_LENGTH || values[0] !== SNAP_VERSION) return null;
  const at = (index: number) => values[index]!;
  const list = (index: number) => Array.from(values.subarray(HEADER + LIST * index, HEADER + LIST * (index + 1)));
  const [stats, kept, powerups, ammo] = [list(0), list(1), list(2), list(3)] as const;
  const target = at(8);
  const count = at(9);
  return {
    time: at(1),
    self: at(2),
    client: at(3),
    move: at(4),
    following: (at(5) & FOLLOWING) !== 0,
    spectating: kept[3] === SPECTATORS,
    weapon: at(6),
    picked: at(7),
    target: target >= 0 && target < 64 ? target : null,
    // Two places, the newest at (count - 1) & 1.
    events: {
      count,
      last: [count - 2, count - 1]
        .filter((n) => n >= 0)
        .map((n) => ({ event: at(10 + (n & 1)) & ~EVENT_BITS, parm: at(12 + (n & 1)) })),
    },
    health: stats[0]!,
    holdable: stats[1]!,
    weapons: stats[2]!,
    armour: stats[3]!,
    score: kept[0]!,
    place: (kept[2]! & ~TIED) + 1,
    tied: (kept[2]! & TIED) !== 0,
    medals: {
      impressive: kept[9]!,
      excellent: kept[10]!,
      defence: kept[11]!,
      assist: kept[12]!,
      humiliation: kept[13]!,
      capture: kept[14]!,
    },
    flag: SIDES.find((_, i) => powerups[FLAG_POWERUP + i]! > 0) ?? null,
    powerups,
    ammo,
  };
}
