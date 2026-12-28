// Half-Life's weapons in words, and what the suit's HUD shows of the ones carried (design/half-life-hud.html, option C):
// the strip at the bottom, one weapon a slot, and the ammunition dials. Pure, so each rule is tested.
import { timesCannon } from "./cannon";
import type { Suit, Weapon } from "./state";

type Words = {
  name: string;
  /** Rounds in a full clip; absent for weapons fired from what is carried. */
  clip?: number;
  /** Its ammunition, for "+ 5 crossbow bolts", and the second kind. */
  ammo?: string;
  second?: string;
};

const WORDS: Readonly<Record<string, Words>> = {
  weapon_crowbar: { name: "Crowbar" },
  weapon_9mmhandgun: { name: "Glock", clip: 17, ammo: "9mm rounds" },
  weapon_357: { name: ".357 Magnum", clip: 6, ammo: ".357 rounds" },
  weapon_9mmar: { name: "MP5", clip: 50, ammo: "9mm rounds", second: "MP5 grenades" },
  weapon_shotgun: { name: "Shotgun", clip: 8, ammo: "shells" },
  weapon_crossbow: { name: "Crossbow", clip: 5, ammo: "crossbow bolts" },
  weapon_rpg: { name: "RPG", clip: 1, ammo: "rockets" },
  weapon_gauss: { name: "Tau cannon", ammo: "uranium" },
  weapon_egon: { name: "Gluon gun", ammo: "uranium" },
  weapon_hornetgun: { name: "Hive hand", ammo: "hornets" },
  weapon_handgrenade: { name: "Grenades", ammo: "hand grenades" },
  weapon_satchel: { name: "Satchels", ammo: "satchel charges" },
  weapon_tripmine: { name: "Tripmines", ammo: "tripmines" },
  weapon_snark: { name: "Snarks", ammo: "snarks" },
};

/** The server says "weapon_9mmAR"; the game's own list of its pictures is "weapon_9mmar". */
export const pictureList = (weapon: string): string => weapon.toLowerCase();

const wordsOf = (weapon: string): Words =>
  WORDS[weapon.toLowerCase()] ?? { name: weapon.replace(/^weapon_/, "").replaceAll("_", " ") };

export const weaponWords = (weapon: string): string => wordsOf(weapon).name;

/** What an ammunition type is called, by a weapon that fires it. */
export function ammoWords(weapons: Suit["weapons"], type: number): string {
  for (const weapon of Object.values(weapons)) {
    const words = wordsOf(weapon.name);
    if (weapon.ammo?.type === type && words.ammo) return words.ammo;
    if (weapon.second?.type === type && words.second) return words.second;
  }
  return "ammunition";
}

const ITEMS: Readonly<Record<string, string>> = {
  item_healthkit: "Health kit",
  item_battery: "Suit battery",
  item_longjump: "Long jump module",
  item_security: "Security card",
  item_antidote: "Antidote",
};

export const itemWords = (item: string): string =>
  ITEMS[item] ?? item.replace(/^(item|weapon|ammo)_/, "").replaceAll("_", " ");

/** The slots of the number keys, 1 to 5. */
export const SLOTS = 5;

export type StripWeapon = {
  id: number;
  name: string;
  /** In hand, or the one the open weapon list is on. */
  chosen: boolean;
  /** Nothing left to fire. */
  empty: boolean;
};
export type StripSlot = { key: number; weapons: StripWeapon[] };

export const carries = (suit: Suit, id: number): boolean => (suit.numbers.weaponBits & (1 << id)) !== 0;

const rounds = (suit: Suit, type: number | undefined) => (type === undefined ? 0 : (suit.ammo[type] ?? 0));

/** Whether a weapon that needs ammunition has none, in its clip or carried. */
export function isEmpty(suit: Suit, weapon: Weapon): boolean {
  if (!weapon.ammo && !weapon.second) return false;
  const clip = Math.max(0, suit.clips[weapon.id] ?? 0);
  return clip + rounds(suit, weapon.ammo?.type) + rounds(suit, weapon.second?.type) === 0;
}

/**
 * The strip: each slot with something in it shows one weapon, the one in hand or its first. While the player looks
 * through the weapon list, the slot they're in shows all of its weapons.
 */
export function strip(suit: Suit): StripSlot[] {
  const { selecting } = suit.numbers;
  const chosen = selecting > 0 ? selecting : suit.active;
  const carried = Object.values(suit.weapons)
    .filter((w) => carries(suit, w.id))
    .sort((a, b) => a.position - b.position || a.id - b.id);
  return Array.from({ length: SLOTS }, (_, slot): StripSlot => {
    const here = carried.filter((w) => w.slot === slot);
    const open = selecting > 0 && here.some((w) => w.id === selecting);
    const one = here.find((w) => w.id === chosen) ?? here.find((w) => w.id === suit.active) ?? here[0];
    return {
      key: slot + 1,
      weapons: (open ? here : one ? [one] : []).map((w) => ({
        id: w.id,
        name: w.name,
        chosen: w.id === chosen,
        empty: isEmpty(suit, w),
      })),
    };
  }).filter((slot) => slot.weapons.length > 0);
}

/** A ring dial: its number, the words under it, and how much of the ring is lit (0 to 1). */
export type Dial = { value: number; label: string; fill: number };

const part = (value: number, of: number) => (of > 0 ? Math.min(1, Math.max(0, value / of)) : 0);

/**
 * The dials for the weapon in hand: what its next shots come from, and its second ammunition. None for a cannon that
 * never runs dry, whose ring round the crosshair says when it fires.
 */
export function ammoDials(suit: Suit): { main: Dial | null; second: Dial | null } {
  const weapon = suit.weapons[suit.active];
  if (!weapon || timesCannon(suit)) return { main: null, second: null };
  const carried = rounds(suit, weapon.ammo?.type);
  const clip = suit.clips[weapon.id] ?? -1;
  const main: Dial | null =
    clip >= 0 && weapon.ammo
      ? { value: clip, label: `of ${carried}`, fill: part(clip, wordsOf(weapon.name).clip ?? clip) }
      : weapon.ammo
        ? { value: carried, label: "left", fill: part(carried, weapon.ammo.max) }
        : null;
  const more = rounds(suit, weapon.second?.type);
  return {
    main,
    second: weapon.second ? { value: more, label: "Grenades", fill: part(more, weapon.second.max) } : null,
  };
}
