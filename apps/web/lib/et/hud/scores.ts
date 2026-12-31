// The scores while Tab is held. As in the original, one sees the class, the rank and what somebody is doing of the own
// side only; who carries something of both.
import { otherSide, type Side, SIDES } from "./classes";
import { clockView } from "./clock";
import type { Score, Statistics } from "./lines";
import { type Match, ownSide, playerOf, selfOf, sideOfPlayer } from "./match";
import { GAME, isWaiting, isWounded } from "./numbers";
import { asWeapon, rankView } from "./pieces";
import { type Levels, type Skill, SKILLS } from "./skills";
import type { OwnNumbers, ScoreRow, ScoreState, ScoresView, SideScores, WeaponCount } from "./view";
import { COUNTED, isAimed } from "./weapons";

/** Before the match, while one can still say that one is ready. */
const isEarly = (state: Match): boolean => {
  const phase = state.numbers?.gameState;
  return phase === GAME.warmup || phase === GAME.waiting || phase === GAME.countdown;
};

function stateOf(state: Match, score: Score, own: boolean): ScoreState {
  if (isEarly(state)) return score.ready ? "ready" : null;
  if (score.carries) return "carries";
  if (!own) return null;
  const n = state.numbers;
  if (n && score.client === n.self) {
    if (isWaiting(n)) return "waits";
    if (isWounded(n)) return "wounded";
    return n.disguised ? "disguised" : n.shieldEnd > n.time ? "started" : null;
  }
  const mate = state.marks.mates.find(({ client }) => client === score.client);
  if (!mate) return null;
  if (mate.state !== "up") return mate.state;
  return mate.disguised ? "disguised" : mate.shielded ? "started" : null;
}

/** A medal shows once for each time it was won. */
const medalsOf = (medals: Levels | null): Skill[] =>
  medals ? SKILLS.flatMap((skill) => Array.from({ length: medals[skill] }, () => skill)) : [];

function rowOf(state: Match, score: Score, side: Side): ScoreRow {
  const player = playerOf(state, score.client);
  const own = (ownSide(state) ?? side) === side;
  return {
    client: score.client,
    name: player?.name ?? "",
    you: score.client === selfOf(state),
    cls: own ? (player?.cls ?? null) : null,
    rank: own && player?.rank != null ? rankView(player.rank, side) : null,
    xp: isEarly(state) ? 0 : score.xp,
    ping: score.ping,
    bot: score.bot || player?.bot === true,
    state: stateOf(state, score, own),
    lives: score.lives,
    medals: medalsOf(player?.medals ?? null),
  };
}

/** The own side first; of one who watches the Allies. */
export const sidesFrom = (own: Side | null): readonly Side[] => (own ? [own, otherSide(own)] : SIDES);

export const sumOf = (list: readonly { xp: number }[]): number => list.reduce((sum, { xp }) => sum + xp, 0);

function sideOf(state: Match, side: Side): SideScores {
  const rows = (state.scores?.list ?? [])
    .filter(({ client }) => sideOfPlayer(state, client) === side)
    .map((score) => rowOf(state, score, side))
    .toSorted((a, b) => b.xp - a.xp || a.client - b.client);
  const pings = rows.flatMap(({ bot, ping }) => (bot || ping === null ? [] : [ping]));
  return {
    side,
    xp: sumOf(rows),
    ping: pings.length ? Math.round(pings.reduce((sum, ping) => sum + ping, 0) / pings.length) : null,
    rows,
  };
}

/** A share of the shots that hit, or null without shots. */
export const accuracyOf = (weapons: readonly { counted: number; shots: number; hits: number }[]): number | null => {
  const aimed = weapons.filter(({ counted }) => isAimed(counted));
  const shots = aimed.reduce((sum, weapon) => sum + weapon.shots, 0);
  return shots > 0 ? Math.min(1, aimed.reduce((sum, weapon) => sum + weapon.hits, 0) / shots) : null;
};
/** With the most kills first, then the most hits. */
export const weaponCounts = (weapons: Statistics["weapons"]): readonly WeaponCount[] =>
  weapons
    .filter(({ shots, hits, kills }) => shots + hits + kills > 0)
    .toSorted((a, b) => b.kills - a.kills || b.hits - a.hits)
    .map(({ counted, shots, hits, kills }) => ({
      weapon: asWeapon(0, COUNTED[counted]!),
      shots,
      hits,
      accuracy: shots > 0 ? Math.min(1, hits / shots) : null,
      kills,
    }));
export const killsOf = ({ weapons }: Statistics): number => weapons.reduce((sum, { kills }) => sum + kills, 0);
/** The game counts only deaths by enemies, with the weapon they had. */
export const deathsOf = ({ weapons }: Statistics): number => weapons.reduce((sum, { deaths }) => sum + deaths, 0);

export function numbersOfOwn(statistics: Statistics | undefined): OwnNumbers | null {
  if (!statistics) return null;
  return {
    kills: killsOf(statistics),
    deaths: deathsOf(statistics),
    accuracy: accuracyOf(statistics.weapons),
    damage: statistics.damage,
    taken: statistics.taken,
    weapons: weaponCounts(statistics.weapons),
  };
}

export function scoresView(state: Match): ScoresView | null {
  if (!state.numbers || !state.scores) return null;
  const list = state.scores.list;
  const watching = list.filter(({ client }) => state.players.has(client) && sideOfPlayer(state, client) === null);
  return {
    clock: clockView(state),
    sides: sidesFrom(ownSide(state)).map((side) => sideOf(state, side)),
    watching: watching.map(({ client, ping }) => ({ name: playerOf(state, client)!.name, ping })),
    livesCounted: list.some(({ lives }) => lives !== null),
    you: ownSide(state) && !isEarly(state) ? numbersOfOwn(state.statistics.get(selfOf(state))) : null,
  };
}
