// The seven skills with what each level gives, the ranks and what the levels cost, in our words.
import type { Side } from "./classes";
import type { Sign } from "./art";

/** In the game's order: SK_BATTLE_SENSE is 0. The last one is the game's Covert Ops skill, by our sign's name. */
export const SKILLS = [
  "battlesense",
  "engineering",
  "firstaid",
  "signals",
  "lightweapons",
  "heavyweapons",
  "disguise",
] as const satisfies readonly Sign[];
export type Skill = (typeof SKILLS)[number];
export type Levels = Readonly<Record<Skill, number>>;

export const SKILL_NAMES: Readonly<Record<Skill, string>> = {
  battlesense: "Battle Sense",
  engineering: "Engineering",
  firstaid: "First Aid",
  signals: "Signals",
  lightweapons: "Light Weapons",
  heavyweapons: "Heavy Weapons",
  disguise: "Covert Ops",
};

/** What levels 1 to 4 give. */
export const REWARDS: Readonly<Record<Skill, readonly [string, string, string, string]>> = {
  battlesense: ["has binoculars", "gets stamina back faster", "has 15 more health", "senses mines"],
  engineering: [
    "carries four more grenades",
    "arms and defuses faster",
    "builds and blows up for a third less charge",
    "takes half the damage of explosions",
  ],
  firstaid: [
    "carries a clip and a grenade more",
    "carries two more syringes, and packs take less charge",
    "gets the wounded up with full health",
    "carries adrenaline",
  ],
  signals: [
    "carries a clip more, and packs take less charge",
    "calls strikes for a third less charge",
    "calls two planes, and longer artillery",
    "sees through disguises",
  ],
  lightweapons: ["carries a clip more", "reloads faster", "shoots steadier", "carries two pistols"],
  heavyweapons: [
    "fires for a third less charge",
    "cools the machine gun faster",
    "moves faster with a heavy weapon",
    "carries a submachine gun too",
  ],
  disguise: [
    "carries a clip more for the scoped rifle",
    "uses satchel and smoke for a third less charge",
    "holds the scope steadier",
    "kills with one stab in the back",
  ],
};

export const RANKS = [
  "Private",
  "Private 1st Class",
  "Corporal",
  "Sergeant",
  "Lieutenant",
  "Captain",
  "Major",
  "Colonel",
  "Brigadier General",
  "Lieutenant General",
  "General",
] as const;
const AXIS_RANKS = [
  "Schütze",
  "Oberschütze",
  "Gefreiter",
  "Feldwebel",
  "Leutnant",
  "Hauptmann",
  "Major",
  "Oberst",
  "Generalmajor",
  "Generalleutnant",
  "General",
] as const;

/** A rank's name on a side, the lowest for a number the game doesn't have. */
export const rankName = (rank: number, side: Side | null): string =>
  (side === "axis" ? AXIS_RANKS : RANKS)[rank] ?? RANKS[0];

/** The XP for levels 1 to 4, unless the server says otherwise. -1: this level is off. */
export const THRESHOLDS = [20, 50, 90, 140] as const;

export const NO_LEVELS: Levels = {
  battlesense: 0,
  engineering: 0,
  firstaid: 0,
  signals: 0,
  lightweapons: 0,
  heavyweapons: 0,
  disguise: 0,
};

/** The levels or medals of a player as the server writes them: one digit a skill. */
export function readDigits(digits: string): Levels {
  const levels: Record<Skill, number> = { ...NO_LEVELS };
  SKILLS.forEach((skill, i) => (levels[skill] = Number(digits[i] ?? 0) || 0));
  return levels;
}
