// The weapons and tools by the game's numbers, in our words and with our drawings: those in the hands (WP_*), those that
// killed somebody (MOD_*), those the statistics count, and what each class may choose.
import { type Art, isShape, type Sign } from "./art";
import type { ClassName, Side } from "./classes";
import type { Skill } from "./skills";

export interface Weapon {
  name: string;
  art: Art;
  /** One in each hand. */
  twice?: true;
}

const weapon = (name: string, art: Art): Weapon => ({ name, art });
const two = (name: string, art: Art): Weapon => ({ name, art, twice: true });

/** By WP_*. */
export const WEAPONS: Readonly<Record<number, Weapon>> = {
  1: weapon("Knife", "knife"),
  2: weapon("Luger", "luger"),
  3: weapon("MP 40", "mp40"),
  4: weapon("Grenade", "stick"),
  5: weapon("Panzerfaust", "panzerfaust"),
  6: weapon("Flamethrower", "flamethrower"),
  7: weapon("Colt", "colt"),
  8: weapon("Thompson", "thompson"),
  9: weapon("Grenade", "grenade"),
  10: weapon("Sten", "sten"),
  11: weapon("Syringe", "syringe"),
  12: weapon("Ammunition", "ammo"),
  13: weapon("Artillery", "artillery"),
  14: weapon("Silenced Luger", "luger"),
  15: weapon("Dynamite", "dynamite"),
  17: weapon("Mortar fire", "mortar"),
  19: weapon("Medkit", "medkit"),
  20: weapon("Binoculars", "binoculars"),
  21: weapon("Pliers", "pliers"),
  22: weapon("Airstrike", "airstrike"),
  23: weapon("K43", "k43"),
  24: weapon("Garand", "garand"),
  25: weapon("Scoped Garand", "scoped"),
  26: weapon("Land mine", "mine"),
  27: weapon("Satchel", "satchel"),
  28: weapon("Satchel", "satchel"),
  29: weapon("Smoke", "smoke"),
  30: weapon("MG 42", "mg"),
  31: weapon("Scoped K43", "scoped"),
  32: weapon("FG 42", "fg42"),
  33: weapon("Machine gun", "mg"),
  34: weapon("Mortar", "mortar"),
  35: two("Two Colts", "colt"),
  36: two("Two Lugers", "luger"),
  37: weapon("Rifle grenade", "k43"),
  38: weapon("Rifle grenade", "garand"),
  39: weapon("Silenced Colt", "colt"),
  40: weapon("Scoped Garand", "scoped"),
  41: weapon("Scoped K43", "scoped"),
  42: weapon("FG 42", "fg42"),
  43: weapon("Mortar", "mortar"),
  44: weapon("Adrenaline", "adrenaline"),
  45: two("Two silenced Colts", "colt"),
  46: two("Two silenced Lugers", "luger"),
  47: weapon("MG 42", "mg"),
  48: weapon("Knife", "knife"),
  49: weapon("Browning", "mg"),
  50: weapon("Browning", "mg"),
  51: weapon("Granatwerfer", "mortar"),
  52: weapon("Granatwerfer", "mortar"),
  53: weapon("Bazooka", "bazooka"),
  54: weapon("MP 34", "mp34"),
  55: weapon("Airstrike", "airstrike"),
};
export const NO_WEAPON: Weapon = { name: "", art: "knife" };
export const weaponOf = (id: number): Weapon => WEAPONS[id] ?? NO_WEAPON;

export const WP = {
  grenadeAxis: 4,
  grenadeAllies: 9,
  syringe: 11,
  ammo: 12,
  dynamite: 15,
  medkit: 19,
  binoculars: 20,
  pliers: 21,
  mine: 26,
  satchel: 27,
  satchelTrigger: 28,
} as const;

/** The digit that takes a tool (the game's weaponbank). */
export const TOOL_BANKS = { [WP.syringe]: 5, [WP.pliers]: 5, [WP.dynamite]: 6 } as const;

/** Drawn by a sign: it has no barrel. */
export const isShapeless = (art: Art): art is Sign => !isShape(art);

const HEAVY: ReadonlySet<number> = new Set([5, 6, 30, 33, 34, 43, 47, 49, 50, 51, 52, 53]);
/** Whether Heavy Weapons is the skill it uses. */
export const isHeavy = (id: number): boolean => HEAVY.has(id);

/** Whether a weapon of the number `id` is among the bits of two words (0 to 31, 32 to 63), as the engine tells them. */
export const inBits = (id: number, low: number, high: number): boolean =>
  ((id < 32 ? low >>> id : high >>> (id - 32)) & 1) === 1;

/* ---- What killed somebody ---- */

/**
 * How somebody died. `words`: said when nobody did it ("Fox fell too far"). `did`: said to the player after the name of
 * who did it ("Weber stabbed you").
 */
export interface Means extends Weapon {
  words: string;
  did: string;
}
const killed = (name: string, art: Art, words = "died", did = "got you"): Means => ({ name, art, words, did });
const by = (id: number, words = "died", did = "got you"): Means => ({ ...weaponOf(id), words, did });
const shot = (id: number): Means => by(id, "died", "shot you");
const cut = (id: number): Means => by(id, "died", "stabbed you");
const blast = (id: number, words = "blew themselves up"): Means => by(id, words, "blew you up");
const RAN_OVER = "ran you over";
const MEANS: Readonly<Record<number, Means>> = {
  1: shot(30),
  2: shot(49),
  3: shot(30),
  4: blast(4),
  5: cut(1),
  6: shot(2),
  7: shot(7),
  8: shot(3),
  9: shot(8),
  10: shot(10),
  11: shot(24),
  12: shot(14),
  13: shot(32),
  14: shot(42),
  15: blast(5),
  16: blast(4),
  17: by(6, "burned", "burned you"),
  18: blast(9),
  19: blast(17, "walked into mortar fire"),
  20: blast(17, "walked into mortar fire"),
  22: blast(15),
  23: blast(22, "walked into an airstrike"),
  24: by(11),
  25: by(12),
  26: blast(13, "walked into artillery"),
  27: killed("Water", "lost", "drowned"),
  28: killed("Acid", "lost"),
  29: killed("Lava", "lost", "burned"),
  30: killed("Crushed", "lost", "was crushed"),
  32: killed("Fall", "lost", "fell too far"),
  33: killed("Gave up", "lost", "ended it"),
  36: killed("Explosion", "dynamite", "was in an explosion", "blew you up"),
  37: shot(24),
  38: shot(23),
  39: blast(37),
  40: blast(38),
  41: blast(26, "stepped on a mine"),
  42: blast(27),
  43: by(29),
  44: shot(30),
  45: shot(39),
  46: shot(25),
  47: killed("Crushed", "build", "was crushed", RAN_OVER),
  48: killed("Crushed", "build", "was crushed", RAN_OVER),
  49: killed("Crushed", "build", "was crushed", RAN_OVER),
  50: shot(31),
  51: shot(31),
  52: blast(34),
  53: shot(35),
  54: shot(36),
  55: shot(45),
  56: shot(46),
  57: by(29),
  60: killed("Pushed", "lost", "died", "pushed you"),
  61: cut(48),
  62: shot(49),
  63: blast(51),
  64: blast(53),
  65: { ...cut(1), name: "Stab in the back" },
  66: shot(54),
};
/** By MOD_*. */
export const meansOf = (means: number): Means => MEANS[means] ?? killed("", "lost");

/* ---- What the statistics count: 28 weapons in the game's order (WS_*) ---- */

export const COUNTED: readonly Weapon[] = [
  weapon("Knife", "knife"),
  weapon("Ka-Bar", "knife"),
  weapon("Luger", "luger"),
  weapon("Colt", "colt"),
  weapon("MP 40", "mp40"),
  weapon("Thompson", "thompson"),
  weapon("Sten", "sten"),
  weapon("FG 42", "fg42"),
  weapon("Panzerfaust", "panzerfaust"),
  weapon("Bazooka", "bazooka"),
  weapon("Flamethrower", "flamethrower"),
  weapon("Grenade", "grenade"),
  weapon("Mortar", "mortar"),
  weapon("Granatwerfer", "mortar"),
  weapon("Dynamite", "dynamite"),
  weapon("Airstrike", "airstrike"),
  weapon("Artillery", "artillery"),
  weapon("Satchel", "satchel"),
  weapon("Rifle grenade", "garand"),
  weapon("Land mine", "mine"),
  weapon("MG 42", "mg"),
  weapon("Browning", "mg"),
  weapon("Garand", "garand"),
  weapon("K43", "k43"),
  weapon("Scoped Garand", "scoped"),
  weapon("Scoped K43", "scoped"),
  weapon("MP 34", "mp34"),
  weapon("Syringe", "syringe"),
];
/** Of these the game counts shots in the head, and takes the accuracy. */
const AIMED: ReadonlySet<number> = new Set([2, 3, 4, 5, 6, 7, 22, 23, 24, 25, 26]);
export const isAimed = (counted: number): boolean => AIMED.has(counted);

/* ---- What one may start with ---- */

/** The server may limit how many of a side carry one: the short names of these limits in configstring 43. */
export type HeavyLimit = "w0" | "w1" | "w2" | "w3" | "w4";

export interface Arm {
  /** The number on each side, as the server takes it. */
  id: Readonly<Record<Side, number>>;
  /** Rounds loaded and in reserve; null where `comes` says it. */
  clip: number | null;
  spare: number;
  comes?: string;
  note?: string;
  limit?: HeavyLimit;
  /** Only with this level of this skill. */
  need?: { skill: Skill; level: number };
}

const SMG: Arm["id"] = { axis: 3, allies: 8 };
const smg = (spare: number): Arm => ({ id: SMG, clip: 30, spare, note: "Close and middle range" });

export const FIRST_ARMS: Readonly<Record<ClassName, readonly Arm[]>> = {
  soldier: [
    smg(60),
    {
      id: { axis: 30, allies: 49 },
      clip: null,
      spare: 0,
      comes: "150 rounds",
      note: "Machine gun, best lying down",
      limit: "w2",
    },
    { id: { axis: 6, allies: 6 }, clip: null, spare: 0, comes: "Fuel 200", note: "Very close range", limit: "w1" },
    {
      id: { axis: 5, allies: 53 },
      clip: null,
      spare: 0,
      comes: "4 rockets",
      note: "Against vehicles and groups",
      limit: "w3",
    },
    { id: { axis: 51, allies: 34 }, clip: null, spare: 0, comes: "15 shells", note: "Far, over walls", limit: "w0" },
  ],
  medic: [smg(0)],
  engineer: [
    smg(30),
    { id: { axis: 23, allies: 24 }, clip: 10, spare: 20, note: "Rifle, also fires grenades", limit: "w4" },
  ],
  fieldops: [smg(30)],
  covertops: [
    { id: { axis: 54, allies: 10 }, clip: 32, spare: 64, note: "Silent, close range" },
    { id: { axis: 32, allies: 32 }, clip: 20, spare: 40, note: "Rifle with a scope" },
    { id: { axis: 31, allies: 25 }, clip: 10, spare: 20, note: "Silent, far range" },
  ],
};

const PISTOL: Arm = { id: { axis: 2, allies: 7 }, clip: 8, spare: 24 };
const PISTOLS: Arm = { id: { axis: 36, allies: 35 }, clip: 16, spare: 48, need: { skill: "lightweapons", level: 4 } };
const SILENCED: Arm = { id: { axis: 14, allies: 39 }, clip: 8, spare: 24 };
const SILENCED_PAIR: Arm = {
  id: { axis: 46, allies: 45 },
  clip: 16,
  spare: 48,
  need: { skill: "lightweapons", level: 4 },
};
const SOLDIERS_SMG: Arm = { ...smg(60), need: { skill: "heavyweapons", level: 4 } };

export const SECOND_ARMS: Readonly<Record<ClassName, readonly Arm[]>> = {
  soldier: [PISTOL, PISTOLS, SOLDIERS_SMG],
  medic: [PISTOL, PISTOLS],
  engineer: [PISTOL, PISTOLS],
  fieldops: [PISTOL, PISTOLS],
  covertops: [SILENCED, SILENCED_PAIR],
};

/** The numbers of all weapons a limit counts, on both sides and also while set up. */
export const LIMITED: Readonly<Record<HeavyLimit, readonly number[]>> = {
  w0: [34, 43, 51, 52],
  w1: [6],
  w2: [30, 47, 49, 50],
  w3: [5, 53],
  w4: [23, 24, 37, 38],
};
