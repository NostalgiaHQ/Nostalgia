// The two sides and the five classes, by the game's numbers and in our words.
import type { Art } from "./art";
import type { Skill } from "./skills";

export type Side = "axis" | "allies";
export const SIDES = ["allies", "axis"] as const satisfies readonly Side[];

/** The game's team_t: 1 Axis, 2 Allies, 3 only watches. */
export const sideOf = (team: number): Side | null => (team === 1 ? "axis" : team === 2 ? "allies" : null);
export const teamOf = (side: Side): 1 | 2 => (side === "axis" ? 1 : 2);
export const otherSide = (side: Side): Side => (side === "axis" ? "allies" : "axis");
export const SIDE_NAMES: Readonly<Record<Side, string>> = { axis: "Axis", allies: "Allies" };

/** In the game's order: PC_SOLDIER is 0. */
export const CLASS_NAMES = ["soldier", "medic", "engineer", "fieldops", "covertops"] as const;
export type ClassName = (typeof CLASS_NAMES)[number];

/** What a class has on it: a sign or an outline with its word, or how many hand grenades. */
export type Carried = { art: Art; word: string } | { art: "grenade"; count: number };

export interface ClassInfo {
  name: string;
  does: string;
  /** The skill that is its own. */
  skill: Skill;
  carries: readonly Carried[];
  /** Hand grenades at a start, without what a skill adds. */
  grenades: number;
}

export const CLASSES: Readonly<Record<ClassName, ClassInfo>> = {
  soldier: {
    name: "Soldier",
    does: "Carries the heavy weapons",
    skill: "heavyweapons",
    grenades: 4,
    carries: [
      { art: "mg", word: "Machine gun" },
      { art: "flamethrower", word: "Flamethrower" },
      { art: "bazooka", word: "Rockets" },
      { art: "mortar", word: "Mortar" },
    ],
  },
  medic: {
    name: "Medic",
    does: "Heals, and gets the wounded back up",
    skill: "firstaid",
    grenades: 1,
    carries: [
      { art: "syringe", word: "Syringes" },
      { art: "medkit", word: "Medkits" },
    ],
  },
  engineer: {
    name: "Engineer",
    does: "Builds, blows up, defuses, lays mines",
    skill: "engineering",
    grenades: 4,
    carries: [
      { art: "pliers", word: "Pliers" },
      { art: "dynamite", word: "Dynamite" },
      { art: "mine", word: "Land mines" },
    ],
  },
  fieldops: {
    name: "Field Ops",
    does: "Gives ammunition, calls airstrikes",
    skill: "signals",
    grenades: 1,
    carries: [
      { art: "ammo", word: "Ammunition" },
      { art: "airstrike", word: "Airstrike" },
      { art: "binoculars", word: "Artillery" },
    ],
  },
  covertops: {
    name: "Covert Ops",
    does: "Scouts, snipes, takes uniforms",
    skill: "disguise",
    grenades: 2,
    carries: [
      { art: "satchel", word: "Satchel" },
      { art: "smoke", word: "Smoke" },
      { art: "binoculars", word: "Binoculars" },
    ],
  },
};

/** The class of the game's number, or null for a number that is none. */
export const classOf = (number: number): ClassName | null => CLASS_NAMES[number] ?? null;
export const classNumber = (cls: ClassName): number => CLASS_NAMES.indexOf(cls);

/** How many hand grenades a class starts with at these skill levels: Engineering 1 adds four, First Aid 1 one. */
export function startGrenades(cls: ClassName, levels: Readonly<Partial<Record<Skill, number>>>): number {
  const more =
    cls === "engineer" && (levels.engineering ?? 0) >= 1 ? 4 : cls === "medic" && (levels.firstaid ?? 0) >= 1 ? 1 : 0;
  return CLASSES[cls].grenades + more;
}

/** What a class carries at these levels, the hand grenades last. */
export const carriedBy = (cls: ClassName, levels: Readonly<Partial<Record<Skill, number>>>): Carried[] => [
  ...CLASSES[cls].carries,
  { art: "grenade", count: startGrenades(cls, levels) },
];
