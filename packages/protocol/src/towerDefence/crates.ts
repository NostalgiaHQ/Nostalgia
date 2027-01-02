// Supply crates: every fifteen waves one comes down by parachute, in a random place under the open sky that players can walk
// to, with a gun or grenades for whoever gets there first. The server's plugin plays by these numbers (td_rules.inc), and the
// simulator knows what a gun is worth.
import { MATCH } from "./rules.ts";

export const CRATES = {
  /** After every so many cleared waves. */
  every: 15,
  /** It is gone once this many more waves are cleared. */
  lasts: 2,
  /** Units a second on its way down, and how high over the ground it starts at most: it lands within the time to build. */
  sinks: 110,
  from: 900,
  /** How near a player has to be to open it. */
  near: 56,
} as const;

/** What can be inside, each with how often it is, of 100. */
export const PRIZES = { rifle: 50, grenades: 30, machineGun: 20 } as const;
export type Prize = keyof typeof PRIZES;

/** Whether a crate comes down once this wave is cleared. */
export const crateAfter = (wave: number): boolean => wave > 0 && wave < MATCH.waves && wave % CRATES.every === 0;

/** What is in the next one, by a number from 0 to 1. */
export function prizeOf(chance: number): Prize {
  let left = chance * 100;
  for (const [prize, share] of Object.entries(PRIZES) as [Prize, number][]) {
    if (left < share) return prize;
    left -= share;
  }
  return "rifle";
}

/** Maps with a roof over all of them, where nothing can come down. The plugin sees that for itself. */
export const ROOFED: readonly string[] = ["td_castle"];
