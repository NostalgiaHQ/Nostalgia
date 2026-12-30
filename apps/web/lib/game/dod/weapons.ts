// Day of Defeat's weapons by the game's numbers for them, which its death messages use too, with one or two of their own.

type Weapon = {
  name: string;
  /** Its picture in the game's HUD list, as the kill feed names it (after "d_"). */
  picture: string;
  /** Thrown: counted with the grenades instead of shown with a clip. */
  thrown?: true;
};

const w = (name: string, picture: string): Weapon => ({ name, picture });
const thrown = (name: string, picture: string): Weapon => ({ name, picture, thrown: true });

const WEAPONS: Readonly<Record<number, Weapon>> = {
  1: w("Knife", "amerknife"),
  2: w("Knife", "gerknife"),
  3: w("Colt .45", "colt"),
  4: w("Luger", "luger"),
  5: w("M1 Garand", "garand"),
  6: w("Scoped K98k", "scopedkar"),
  7: w("Thompson", "thompson"),
  8: w("StG 44", "mp44"),
  9: w("Springfield", "spring"),
  10: w("K98k", "kar"),
  11: w("BAR", "bar"),
  12: w("MP40", "mp40"),
  13: thrown("Grenade", "grenade"),
  14: thrown("Stick grenade", "stick"),
  15: thrown("Live stick grenade", "stick"),
  16: thrown("Live grenade", "grenade"),
  17: w("MG42", "mg42"),
  18: w(".30 cal", "30cal"),
  19: w("Spade", "spade"),
  20: w("M1 carbine", "m1carbine"),
  21: w("MG34", "mg34"),
  22: w("M3 grease gun", "greasegun"),
  23: w("FG 42", "fg42"),
  24: w("K43", "k43"),
  25: w("Lee-Enfield", "enfield"),
  26: w("Sten", "sten"),
  27: w("Bren", "bren"),
  28: w("Webley", "webley"),
  29: w("Bazooka", "bazooka"),
  30: w("Panzerschreck", "pschreck"),
  31: w("PIAT", "piat"),
  35: w("Paratrooper’s knife", "paraknife"),
  36: thrown("Mills bomb", "britgrenade"),
  37: w("Scoped FG 42", "scopedfg42"),
  38: w("Scoped Lee-Enfield", "scopedenfield"),
  39: w("Folding carbine", "fcarbine"),
  40: w("Fighting knife", "britknife"),
};

export const weaponName = (id: number): string => WEAPONS[id]?.name ?? "";
export const weaponPicture = (id: number): string | null => WEAPONS[id]?.picture ?? null;
export const isThrown = (id: number): boolean => WEAPONS[id]?.thrown === true;

/** What the death messages number past the weapons above, which they share up to the PIAT. */
const DEATHS: Readonly<Record<number, Weapon>> = {
  32: w("Mortar", "mortar"),
  35: w("Scoped FG 42", "scopedfg42"),
  36: w("Folding carbine", "fcarbine"),
  37: w("Bayonet", "bayonet"),
  38: w("Scoped Lee-Enfield", "scopedenfield"),
  39: w("Mills bomb", "britgrenade"),
  40: w("Fighting knife", "britknife"),
  41: w("Mortar", "germortar"),
  42: w("Rifle butt", "garandbutt"),
  43: w("Bayonet", "enfbayonet"),
};
const WORLD = w("The world", "world");

/** What killed, by a death message's number: its name, and its picture in the game's HUD list. */
export function deathBy(weapon: number): { name: string; picture: string } {
  const found = weapon <= 31 ? WEAPONS[weapon] : DEATHS[weapon];
  return found ?? WORLD;
}

const BY_PICTURE = new Map(
  [...Object.values(DEATHS), ...Object.values(WEAPONS), WORLD].map((it) => [it.picture, it.name]),
);
/** The name of what a picture in the kill feed shows. */
export const pictureName = (picture: string): string => BY_PICTURE.get(picture) ?? "";
