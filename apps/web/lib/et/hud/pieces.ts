// The small pieces the parts of the HUD share: a weapon, a rank, a person, as the drawings take them.
import { CLASSES, type ClassName, type Side } from "./classes";
import { type Match, playerOf, selfOf, sideOfPlayer } from "./match";
import { type HudNumbers } from "./numbers";
import { type Levels, rankName, SKILL_NAMES, type Skill } from "./skills";
import type { RankView, SkillView, WeaponView, WhoView } from "./view";
import { inBits, isHeavy, type Weapon, weaponOf } from "./weapons";

export const asWeapon = (id: number, { name, art, twice }: Weapon): WeaponView => ({
  id,
  name,
  art,
  twice: twice === true,
});
export const weaponView = (id: number): WeaponView => asWeapon(id, weaponOf(id));

export const rankView = (level: number, side: Side | null): RankView => ({ level, name: rankName(level, side) });
export const skillView = (skill: Skill, levels: Levels): SkillView => ({
  skill,
  name: SKILL_NAMES[skill],
  level: levels[skill],
});
/** The three skills the game shows of a player: the class's own, Battle Sense, and that of the weapon in the hand. */
export function shownSkills(cls: ClassName, weapon: number, mounted: boolean): readonly Skill[] {
  const heavy = (mounted || isHeavy(weapon)) && cls !== "soldier";
  return [CLASSES[cls].skill, "battlesense", heavy ? "heavyweapons" : "lightweapons"];
}

/** Null for nobody, and for one the page knows nothing of. */
export function whoView(state: Match, client: number): WhoView | null {
  const player = playerOf(state, client);
  if (!player) return null;
  return { client, name: player.name, side: sideOfPlayer(state, client), you: client === selfOf(state) };
}

/** Whose numbers they are, when they are another's: one follows a player, or waits and sees a mate's game. */
export const throughOther = (n: HudNumbers): boolean => n.client !== n.self;

export const holds = (n: HudNumbers, id: number): boolean => inBits(id, n.weaponsLow, n.weaponsHigh);
export const usable = (n: HudNumbers, id: number): boolean => inBits(id, n.usableLow, n.usableHigh);
export const charged = (n: HudNumbers, id: number): boolean => inBits(id, n.chargedLow, n.chargedHigh);

/** The most health somebody of a side may have: more with each medic on it, and with Battle Sense 3. */
export function mostHealth(state: Match, client: number): number {
  const player = playerOf(state, client);
  if (!player) return 100;
  let medics = 0;
  for (const { team, cls } of state.players.values()) if (team === player.team && cls === "medic") medics++;
  const base = Math.min(125, 100 + medics * 10) + ((player.skills?.battlesense ?? 0) >= 3 ? 15 : 0);
  return player.cls === "medic" ? Math.floor(base * 1.12) : base;
}

/** "1,480". */
export const written = (number: number): string => number.toLocaleString("en-GB");
/** "3 players", "1 player". */
export const count = (number: number, one: string, many = `${one}s`): string =>
  `${number} ${number === 1 ? one : many}`;
/** "A", "A and B", "A, B and C". */
export const listed = (words: readonly string[], and = "and"): string =>
  words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} ${and} ${words.at(-1)}`;
