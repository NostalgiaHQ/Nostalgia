// The lower left corner: health, class, rank, XP and skills of the player, or of whom they look through.
import type { ClassName } from "./classes";
import { classOf } from "./classes";
import { levelsOf, type Match, playerOf, sideOfPlayer } from "./match";
import { isOver, isWaiting, isWatcher } from "./numbers";
import { rankView, shownSkills, skillView, throughOther } from "./pieces";
import type { OwnView } from "./view";

/** Health below this is low. */
const LOW = 40;
const UNDER_WATER = 1000;

export function ownView(state: Match): OwnView | null {
  const n = state.numbers;
  if (!n || isOver(n)) return null;
  const other = throughOther(n);
  const player = playerOf(state, n.client);
  const side = sideOfPlayer(state, n.client);
  // Flies freely, waits with nobody to look through and so has no numbers, or a mate's texts have not come.
  if (!side || (!other && (isWatcher(n) || isWaiting(n)))) return null;
  // While one waits the engine's class is the player's own, not the mate's.
  const cls: ClassName | null = other ? (player?.cls ?? null) : classOf(n.class);
  if (!cls) return null;
  return {
    through: other ? (player?.name ?? null) : null,
    side,
    cls,
    rank: rankView(player?.rank ?? 0, side),
    xp: n.xp,
    health: Math.max(0, n.health),
    healthMax: Math.max(1, n.maxHealth),
    low: n.health < LOW,
    skills: shownSkills(cls, n.weapon, n.mounted !== 0).map((skill) => skillView(skill, levelsOf(state, n.client))),
    lives: n.livesLeft < 0 || other ? null : n.livesLeft,
    carries: n.carries !== 0,
    disguise: n.disguised ? classOf(n.disguiseClass) : null,
    underWater: n.breath < UNDER_WATER,
    adrenaline: n.adrenalineEnd > n.time,
    shielded: !isWaiting(n) && n.shieldEnd > n.time,
  };
}
