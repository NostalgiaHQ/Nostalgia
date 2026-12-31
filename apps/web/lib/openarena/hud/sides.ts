// Both teams as the row of gauges at the top shows them (design/openarena-hud.html, A Dials with 1 Faces): the player's own on
// the left with everyone's health, the player's too, and the other side only by who is there and who isn't. Pure.
import { goalOf as quakeGoalOf, deathsIn, DOWN_MS, ownSide, scoreOf } from "../../quake3/hud/team";
import type { HudState } from "../../quake3/hud/match";
import type { Weapon } from "../../quake3/hud/names";
import { otherSide, type Side } from "../../quake3/hud/servertext";
import { type ArenaState, isElimination } from "./match";

export type Seat = {
  client: number;
  name: string;
  head: string;
  /** Null for the other side, whose health the server keeps to itself. */
  health: number | null;
  weapon: Weapon | null;
  /** Out of the round, or fragged a moment ago. */
  out: boolean;
};
export type Bench = { side: Side; score: number; seats: readonly Seat[] };
export type Benches = { own: Side | null; left: Bench; right: Bench };

/** `now` is the page's clock: outside Elimination a fragged player is grey for a moment, as the game doesn't say when they are back. */
export function benchesOf(state: ArenaState, now: number): Benches {
  const own = ownSide(state);
  const left = own ?? "red";
  const viewer = state.follows ?? state.self;
  const rounds = isElimination(state.rules);
  const deaths = deathsIn(state.kills);
  const bench = (side: Side): Bench => ({
    side,
    score: scoreOf(state, side),
    seats: [...state.players]
      .filter(([, player]) => player.side === side)
      .toSorted(([a], [b]) => a - b)
      .map(([client, { name, head }]) => {
        const mate = side === own ? state.mates.get(client) : undefined;
        const health = side !== own ? null : client === viewer ? state.health : (mate?.health ?? null);
        const fell = now - (deaths.get(client) ?? -Infinity) < DOWN_MS;
        const out = rounds ? (state.round?.out.has(client) ?? false) : fell || health === 0;
        return {
          client,
          name,
          head,
          health: out && health !== null ? 0 : health,
          weapon: client === viewer ? state.weapon : (mate?.weapon ?? null),
          out,
        };
      }),
  });
  return { own, left: bench(left), right: bench(otherSide(left)) };
}

/** The player is the last of their team still in the round: how many are left on the other side. Null otherwise. */
export function lastAlive(state: ArenaState): number | null {
  if (!isElimination(state.rules) || state.phase !== "playing" || state.round?.ended || state.round?.counts != null) {
    return null;
  }
  const { own, left, right } = benchesOf(state, 0);
  if (!own || left.seats.length < 2) return null;
  const alive = ({ seats }: Bench) => seats.filter(({ out }) => !out);
  const mates = alive(left);
  const foes = alive(right).length;
  return mates.length === 1 && mates[0]!.client === state.self && foes > 0 ? foes : null;
}

/** What ends the match: frags, flag captures, or in Elimination the rounds a team won, which is the captures' limit too. */
export const goalOf = (state: Pick<HudState, "rules">): number =>
  isElimination(state.rules) ? (state.rules?.captures ?? 0) : quakeGoalOf(state);
