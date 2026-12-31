// What one picks up, as a line of the match's news, in our words.
import { weaponOf, WP } from "./weapons";

/** IT_*: what an item is. */
const ITEM = { weapon: 1, ammo: 2, health: 4, team: 8 } as const;
/** PM_*: the kind of news the game makes of it. */
const NEWS = { message: 4, objective: 5, ammo: 8, health: 9, weapon: 10 } as const;

export interface Pickup {
  kind: number;
  text: string;
  /** It may have brought hand grenades: how many, nobody says. */
  supplies: boolean;
}

/** `type` and `weapon`: the item's as the engine tells them; `name`: the game's own words, for what ours don't know. */
export function pickupOf(type: number, weapon: number, name: string): Pickup {
  // A field ops' pack is a weapon of its own in the game.
  if (type === ITEM.ammo || weapon === WP.ammo)
    return { kind: NEWS.ammo, text: "Picked up ammunition", supplies: true };
  if (type === ITEM.health) return { kind: NEWS.health, text: "Picked up health", supplies: false };
  if (type === ITEM.team) return { kind: NEWS.objective, text: "You carry an objective now", supplies: false };
  const known = type === ITEM.weapon ? weaponOf(weapon).name : "";
  return {
    kind: type === ITEM.weapon ? NEWS.weapon : NEWS.message,
    text: known ? `Picked up: ${known}` : `Picked up ${name || "something"}`,
    supplies: false,
  };
}
