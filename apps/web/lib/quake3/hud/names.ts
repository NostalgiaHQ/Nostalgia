// What the game's numbers stand for: its weapons, items, power-ups and causes of death, in the order of its own lists
// (ioquake3's code/game/bg_public.h and bg_misc.c). Pure.
export const WEAPONS = [
  "gauntlet",
  "machinegun",
  "shotgun",
  "grenade",
  "rocket",
  "lightning",
  "railgun",
  "plasma",
  "bfg",
] as const;
export type Weapon = (typeof WEAPONS)[number];

export const WEAPON_NAMES: Readonly<Record<Weapon, string>> = {
  gauntlet: "gauntlet",
  machinegun: "machine gun",
  shotgun: "shotgun",
  grenade: "grenade launcher",
  rocket: "rocket launcher",
  lightning: "lightning gun",
  railgun: "railgun",
  plasma: "plasma gun",
  bfg: "BFG",
};

/** The weapon the game numbers `id` (weapon_t). The grappling hook, 10, is on none of its maps. */
export const weaponOf = (id: number): Weapon | null => WEAPONS[id - 1] ?? null;

export const POWERUPS = ["quad", "suit", "haste", "invisible", "regeneration", "flight"] as const;
export type Powerup = (typeof POWERUPS)[number];
export const POWERUP_NAMES: Readonly<Record<Powerup, string>> = {
  quad: "Quad",
  suit: "Battle suit",
  haste: "Haste",
  invisible: "Invisible",
  regeneration: "Regeneration",
  flight: "Flight",
};

/** The game counts a flag as a power-up of whoever has it: red's is this number, and blue's the next. */
export const FLAG_POWERUP = 7;

/** What the game gives a medal for. The last three are Capture the Flag's. */
export type Medal = "excellent" | "impressive" | "humiliation" | "capture" | "assist" | "defence";

export type Holdable = "teleporter" | "medkit";
export const HOLDABLE_NAMES: Readonly<Record<Holdable, string>> = { teleporter: "Teleporter", medkit: "Medkit" };

/** How a player died: a weapon, or what the map or they themselves did. */
export type Cause = Weapon | "telefrag" | "lava" | "slime" | "water" | "fall" | "skull";

/** meansOfDeath_t, without the team arena's. */
const CAUSES: readonly Cause[] = [
  "skull", // unknown
  "shotgun",
  "gauntlet",
  "machinegun",
  "grenade",
  "grenade",
  "rocket",
  "rocket",
  "plasma",
  "plasma",
  "railgun",
  "lightning",
  "bfg",
  "bfg",
  "water",
  "slime",
  "lava",
  "skull", // crushed
  "telefrag",
  "fall",
  "skull", // suicide
  "skull", // a target's laser
  "skull", // a trigger
];
export const causeOf = (means: number): Cause => CAUSES[means] ?? "skull";

const isWeapon = (cause: Cause): cause is Weapon => (WEAPONS as readonly string[]).includes(cause);
/** The line under "Fragged by". */
export function withWhat(cause: Cause): string | null {
  if (cause === "telefrag") return "by teleporting into you";
  return isWeapon(cause) ? `with the ${WEAPON_NAMES[cause]}` : null;
}
/** What the death screen says of a death nobody else caused. */
export function ownDeath(cause: Cause, ownWeapon: boolean): string {
  if (ownWeapon && isWeapon(cause)) return "You fragged yourself";
  switch (cause) {
    case "lava":
      return "You fell into the lava";
    case "slime":
      return "You melted in the slime";
    case "water":
      return "You drowned";
    case "fall":
      return "You fell too far";
    default:
      return "You died";
  }
}

export type ItemKind = "health" | "armour" | Weapon | Powerup | Holdable;
export type Item = {
  name: string;
  kind: ItemKind;
  /** Seconds until it is back where it was taken (g_items.c), for the ones worth waiting for in a duel. */
  back?: number;
};
const item = (name: string, kind: ItemKind, back?: number): Item => ({ name, kind, ...(back ? { back } : {}) });
/** bg_itemlist, whose first entry is none. */
const ITEMS: readonly (Item | null)[] = [
  null,
  item("Armour shard", "armour"),
  item("Armour", "armour", 25),
  item("Heavy armour", "armour", 25),
  item("5 health", "health"),
  item("25 health", "health"),
  item("50 health", "health"),
  item("Mega health", "health", 35),
  item("Gauntlet", "gauntlet"),
  item("Shotgun", "shotgun"),
  item("Machine gun", "machinegun"),
  item("Grenade launcher", "grenade"),
  item("Rocket launcher", "rocket"),
  item("Lightning gun", "lightning"),
  item("Railgun", "railgun"),
  item("Plasma gun", "plasma"),
  item("BFG", "bfg"),
  null, // the grappling hook
  item("Shells", "shotgun"),
  item("Bullets", "machinegun"),
  item("Grenades", "grenade"),
  item("Cells", "plasma"),
  item("Lightning", "lightning"),
  item("Rockets", "rocket"),
  item("Slugs", "railgun"),
  item("BFG ammo", "bfg"),
  item("Teleporter", "teleporter"),
  item("Medkit", "medkit"),
  item("Quad damage", "quad"),
  item("Battle suit", "suit"),
  item("Haste", "haste"),
  item("Invisibility", "invisible"),
  item("Regeneration", "regeneration"),
  item("Flight", "flight"),
];
export const itemOf = (index: number): Item | null => ITEMS[index] ?? null;
export function holdableOf(index: number): Holdable | null {
  const kind = itemOf(index)?.kind;
  return kind === "teleporter" || kind === "medkit" ? kind : null;
}

/** 1st, 2nd, 3rd, 4th, 11th, 21st. */
export function placeName(place: number): string {
  const ten = place % 100;
  const suffix = ten > 10 && ten < 14 ? "th" : (["th", "st", "nd", "rd"][place % 10] ?? "th");
  return `${place}${suffix}`;
}

/** A name or a line without the game's colours (^1) and its marks round a chat's name. */
// oxlint-disable-next-line no-control-regex -- the game marks names in chat with character 25
export const plainText = (text: string): string => text.replace(/\^[^^]|[\u0000-\u001f]/g, "").trim();
