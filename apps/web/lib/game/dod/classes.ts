// Day of Defeat's soldiers: each side's classes in the order of the game's own menus, with what each carries and is for.
// The numbers are the game's (dod_shared.h); the ranks are its own words. The mortar's three are left out: the game
// never lets anyone pick them.

export const TEAM = { none: 0, allies: 1, axis: 2, spectators: 3 } as const;
export type Side = 1 | 2;
export const isSide = (team: number | undefined): team is Side => team === TEAM.allies || team === TEAM.axis;
export const otherSide = (side: Side): Side => (side === TEAM.allies ? TEAM.axis : TEAM.allies);

export type Soldier = {
  id: number;
  /** What picks it (`cls_…`). */
  command: string;
  name: string;
  weapon: string;
  /** The weapon's number (weapons.ts), for its picture. */
  weaponId: number;
  about: string;
  also: string;
};

const soldier = (
  id: number,
  command: string,
  name: string,
  weapon: string,
  weaponId: number,
  about: string,
  also: string,
): Soldier => ({ id, command, name, weapon, weaponId, about, also });

const COLT = "Colt .45, two grenades, a knife";
const LUGER = "Luger, two grenades, a spade";
const WEBLEY = "Webley, two grenades, a knife";
const LONG_SHOTS = "Kills far away with one shot, and is slow to fire the next. Keep your distance.";
const ROCKETS = "One rocket at a time, for tanks and for men behind walls. Put it on your shoulder before you fire.";

const AMERICANS: readonly Soldier[] = [
  soldier(
    1,
    "cls_garand",
    "Rifleman",
    "M1 Garand",
    5,
    "Eight rounds, one for each pull of the trigger. Two hits stop anyone.",
    COLT,
  ),
  soldier(
    2,
    "cls_carbine",
    "Staff Sergeant",
    "M1 carbine",
    20,
    "Light and quick, with fifteen rounds. Weaker than the Garand, and easier to fire fast.",
    COLT,
  ),
  soldier(
    3,
    "cls_tommy",
    "Master Sergeant",
    "Thompson",
    7,
    "The strongest gun up close. It climbs, so fire in short bursts.",
    COLT,
  ),
  soldier(4, "cls_grease", "Sergeant", "M3 grease gun", 22, "Slow to fire and steady, for rooms and corners.", COLT),
  soldier(5, "cls_spring", "Sniper", "Springfield", 9, LONG_SHOTS, "Colt .45, a knife"),
  soldier(
    6,
    "cls_bar",
    "Support Infantry",
    "BAR",
    11,
    "Rifle rounds at a machine gun’s pace, twenty at a time. Kneel to hold it still.",
    COLT,
  ),
  soldier(
    7,
    "cls_30cal",
    "Machine Gunner",
    ".30 cal",
    18,
    "Holds a street alone. Lie down or find a wall to rest it on before you fire.",
    "Colt .45, a knife",
  ),
  soldier(8, "cls_bazooka", "Bazooka", "M1 bazooka", 29, ROCKETS, "Colt .45, M1 carbine, a knife"),
];

const BRITISH: readonly Soldier[] = [
  soldier(21, "cls_enfield", "Rifleman", "Lee-Enfield", 25, "Ten rounds, and a bayonet for when they run out.", WEBLEY),
  soldier(
    22,
    "cls_sten",
    "Sergeant Major",
    "Sten",
    26,
    "A light gun for rooms and corners. Fire in short bursts.",
    WEBLEY,
  ),
  soldier(23, "cls_enfields", "Marksman", "Scoped Lee-Enfield", 38, LONG_SHOTS, "Webley, a knife"),
  soldier(
    24,
    "cls_bren",
    "Gunner",
    "Bren",
    27,
    "Thirty rifle rounds at a machine gun’s pace. Rest it on a wall to hold it still.",
    WEBLEY,
  ),
  soldier(25, "cls_piat", "PIAT", "PIAT", 31, ROCKETS, "Webley, a knife"),
];

const K98 = soldier(
  10,
  "cls_k98",
  "Grenadier",
  "Karabiner 98k",
  10,
  "One hit to the chest is enough. Five rounds, with a pull of the bolt after each.",
  LUGER,
);
const K43 = soldier(
  11,
  "cls_k43",
  "Stosstruppe",
  "Karabiner 43",
  24,
  "Ten rounds, one for each pull of the trigger.",
  LUGER,
);
const MP40 = soldier(12, "cls_mp40", "Unteroffizier", "MP40", 12, "Steady and quick, for rooms and corners.", LUGER);
const MP44 = soldier(
  13,
  "cls_mp44",
  "Sturmtruppe",
  "StG 44",
  8,
  "Good near and far. It climbs, so fire in short bursts.",
  LUGER,
);
const K98S = soldier(14, "cls_k98s", "Scharfschütze", "Scoped Karabiner 98k", 6, LONG_SHOTS, "Luger, a spade");
const MG34 = soldier(
  17,
  "cls_mg34",
  "MG34-Schütze",
  "MG34",
  21,
  "Seventy-five rounds. Lie down or find a wall to rest it on before you fire.",
  "Luger, a spade",
);
const MG42 = soldier(
  18,
  "cls_mg42",
  "MG42-Schütze",
  "MG42",
  17,
  "The fastest gun here. Rest it on something, and let the barrel cool between bursts.",
  "Luger, a spade",
);
const PSCHRECK = soldier(19, "cls_pschreck", "Panzerjäger", "Panzerschreck", 30, ROCKETS, "Luger, K43, a spade");

const GERMANS: readonly Soldier[] = [K98, K43, MP40, MP44, K98S, MG34, MG42, PSCHRECK];
const GERMAN_PARATROOPERS: readonly Soldier[] = [
  K98,
  K43,
  MP40,
  MP44,
  K98S,
  soldier(
    15,
    "cls_fg42",
    "Fg42-Zweibein",
    "FG 42",
    23,
    "A rifle that fires like a machine gun. Rest it on a wall to hold it still.",
    LUGER,
  ),
  soldier(
    16,
    "cls_fg42_s",
    "Fg42-Zielfernrohr",
    "Scoped FG 42",
    37,
    "Twenty rounds and a scope, one for each pull of the trigger.",
    LUGER,
  ),
  MG34,
  MG42,
  PSCHRECK,
];

/** Everyone, by the game's number. */
export const SOLDIERS: ReadonlyMap<number, Soldier> = new Map(
  [...AMERICANS, ...BRITISH, ...GERMAN_PARATROOPERS].map((it) => [it.id, it]),
);
export const RANDOM_CLASS = "cls_random";

/** The game's class menus by their numbers (VGUIMenu). */
type ClassMenu = {
  side: Side;
  /** The game's number of the menu's first class: the mask it sends counts from there. */
  first: number;
  soldiers: readonly Soldier[];
};
const CLASS_MENUS: Readonly<Record<number, ClassMenu>> = {
  10: { side: TEAM.allies, first: 1, soldiers: AMERICANS },
  11: { side: TEAM.allies, first: 1, soldiers: AMERICANS },
  12: { side: TEAM.allies, first: 21, soldiers: BRITISH },
  13: { side: TEAM.axis, first: 10, soldiers: GERMANS },
  14: { side: TEAM.axis, first: 10, soldiers: GERMAN_PARATROOPERS },
};
export const TEAM_MENU = 2;

export type ClassChoice = Soldier & {
  /** The key that picks it, 1 to 10 (10 is 0's). */
  key: number;
  /** Why it can't be picked: the server allows none of it, or enough men play it. */
  shut: "off" | "full" | null;
};
export type ClassPicker = { side: Side; choices: readonly ClassChoice[] };

/** A class menu as the server sent it: the low bits of `mask` are the classes allowed, the high ones those that are full. */
export function classPicker(menu: number, mask: number): ClassPicker | null {
  const found = CLASS_MENUS[menu];
  if (!found) return null;
  const has = (bit: number) => (mask & (1 << bit)) !== 0;
  return {
    side: found.side,
    choices: found.soldiers.map((it, i) => {
      const bit = it.id - found.first;
      return { ...it, key: i + 1, shut: !has(bit) ? "off" : has(bit + 16) ? "full" : null };
    }),
  };
}
