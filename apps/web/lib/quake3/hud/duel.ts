// A duel as its HUD shows it (design/quake3-duel-hud.html, B2): who faces whom, the match's line with every frag on it,
// and those who wait for the winner. Pure, so it is unit tested.
import type { Frag, HudState } from "./match";
import { placeName } from "./names";
import type { Player } from "./servertext";

export type Side = { client: number; score: number };
/** `left` is the player, or the one they watch. Without either it is the one who leads. */
export type Duel = { left: Side | null; right: Side | null };

export function duelOf(state: HudState): Duel {
  const { players, self, follows, rows, place, tied, first, second } = state;
  const two = [...players].filter(([, player]) => !player.spectator).map(([client]) => client);
  const listed = (client: number): Side => ({ client, score: rows.find((row) => row.client === client)?.score ?? 0 });
  const seen = follows ?? (two.includes(self) ? self : null);
  if (seen === null) {
    const [left = null, right = null] = two.map(listed).toSorted((a, b) => b.score - a.score);
    return { left, right };
  }
  const other = two.find((client) => client !== seen);
  // The server says the two best scores with every change; the list only when it is asked.
  const theirs = place === 1 && !tied ? second : first;
  return {
    left: { client: seen, score: state.score },
    right: other === undefined ? null : { client: other, score: theirs ?? 0 },
  };
}

/** Seconds past the time limit, when the next frag decides it. Null before that, and once it is decided. */
export function suddenDeath(state: HudState): number | null {
  const { rules, played, warmup, phase } = state;
  if (!rules?.minutes || played === null || warmup !== null || phase === "over") return null;
  const past = played - rules.minutes * 60;
  const { left, right } = duelOf(state);
  return past >= 0 && left && right && left.score === right.score ? past : null;
}

/** A line without a time limit is this long at first, and shrinks its marks after. */
const OPEN_SECONDS = 600;
export type Mark = Frag & {
  /** Where it is on the line, from 0 to 1. */
  along: number;
  /** Whose frag it is. Nobody's when the player fell, or did it themselves. */
  side: "left" | "right" | "nobody";
};
export function matchLine({ story, played, rules }: HudState, left: number | null): { now: number; marks: Mark[] } {
  const seconds = played ?? 0;
  const length = Math.max(rules?.minutes ? rules.minutes * 60 : OPEN_SECONDS, seconds);
  return {
    now: seconds / length,
    marks: story.map((frag) => ({
      ...frag,
      along: Math.min(1, frag.seconds / length),
      side: frag.killer === null ? "nobody" : frag.killer === left ? "left" : "right",
    })),
  };
}

/** Those who wait to play, the next first: the server lists them in that order. */
export const queueOf = ({ rows, players }: HudState): number[] =>
  rows.map(({ client }) => client).filter((client) => players.get(client)?.spectator);

/** What a player who waits reads about their turn. Null while the list hasn't come. */
export function turnOf(state: HudState): string | null {
  const queue = queueOf(state);
  const at = queue.indexOf(state.self);
  if (at < 0) return null;
  if (at === 0) return "You play the winner next";
  return `You’re ${placeName(at + 1)} in line, after ${state.players.get(queue[at - 1]!)!.name}`;
}

const count = (value: number, one: string, more: string) => `${value} ${value === 1 ? one : more}`;
export const recordOf = ({ wins, losses }: Pick<Player, "wins" | "losses">): string =>
  wins + losses === 0 ? "First match" : `${count(wins, "win", "wins")}, ${count(losses, "loss", "losses")}`;

/** Under the name of whom the player fragged. */
export function standingOf({ left, right }: Duel, leftName: string, rightName: string, own: boolean): string {
  const [a, b] = [left?.score ?? 0, right?.score ?? 0];
  if (a === b) return `Level at ${a}`;
  const lead = a > b ? (own ? "You lead" : `${leftName} leads`) : `${rightName} leads`;
  return `${lead} by ${Math.abs(a - b)}, ${a} to ${b}`;
}
