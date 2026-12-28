// Who is winning a Half-Life match: the scoreboard's order, each team's frags, and our place for the clock. Pure.
import type { PlayerInfo } from "../engine/players";
import type { TeamName } from "../match/messages";
import { byScore, type Row } from "../match/scoreboard";
import type { MatchState } from "../match/state";
import { isOut } from "./round";
import { sideOf, type Suit, teamWords } from "./state";

export type BoardTeam = {
  key: string;
  /** The team's name; "" for the one list where everyone plays alone. */
  name: string;
  side: TeamName;
  /** What the team is ahead by: its players' frags, or in Capture the Flag its captures. */
  frags: number;
  rows: Row[];
};
export type Board = { teams: BoardTeam[]; spectators: Row[] };

const fragsOf = (rows: readonly Row[]) => rows.reduce((n, r) => n + r.frags, 0);

/** The scoreboard: one list, or each team with its players, in the server's order of teams, best player first. */
export function board(info: readonly PlayerInfo[], state: MatchState, suit: Suit): Board {
  const rows = info.map((i): Row => ({
    ...i,
    frags: 0,
    deaths: 0,
    bomb: false,
    vip: false,
    ...state.players[i.index],
    dead: isOut(suit.round, i.index),
    team: sideOf(suit, i.index),
    admin: !i.bot && (state.adminBadges & (1 << (i.index - 1))) !== 0,
  }));
  const spectators = rows.filter((r) => r.team === "SPECTATOR");
  const playing = rows.filter((r) => r.team !== "SPECTATOR").sort(byScore);
  if (!suit.numbers.teamplay)
    return { teams: [{ key: "", name: "", side: "T", frags: fragsOf(playing), rows: playing }], spectators };
  const teamOf = (r: Row) => (suit.teamOf[r.index] ?? "").toLowerCase();
  const names = new Map(suit.teams.map((name) => [name.toLowerCase(), name]));
  for (const row of playing) if (!names.has(teamOf(row))) names.set(teamOf(row), suit.teamOf[row.index] ?? "");
  const teams = [...names].flatMap(([key, name], i): BoardTeam[] => {
    const own = playing.filter((r) => teamOf(r) === key);
    // The two teams of the match show even while empty; others only with players.
    if (!own.length && i > 1) return [];
    const side = i === 0 ? "T" : i === 1 ? "CT" : "UNASSIGNED";
    const frags = suit.flags?.score[i] ?? fragsOf(own);
    return [{ key, name: name ? teamWords(name) : "Joining", side, frags, rows: own }];
  });
  return { teams, spectators };
}

/** "1st", "2nd", "3rd", "4th", "11th". */
export function ordinal(n: number): string {
  const tens = n % 100;
  const ending = tens > 10 && tens < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${ending}`;
}

/** Our place among everyone playing, and our frags; those level with us share the place. Null while we don't play. */
export function standing({ teams }: Board): { place: number; frags: number } | null {
  const rows = teams.flatMap((team) => team.rows);
  const me = rows.find((r) => r.me);
  return me ? { place: 1 + rows.filter((r) => r.frags > me.frags).length, frags: me.frags } : null;
}

/** What a mode counts as frags: kills, in rounds the ones a player has won, and with flags points for them as well. */
export const scoreWord = ({ round, flags }: Pick<Suit, "round" | "flags">, count: number): string =>
  `${round ? "win" : flags ? "point" : "frag"}${count === 1 ? "" : "s"}`;

/** Time left as a clock shows it: "6:42", or "1:05:09" from an hour up. */
export function clockText(seconds: number): string {
  const two = (n: number) => String(n).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours ? `${hours}:${two(minutes)}:${two(seconds % 60)}` : `${minutes}:${two(seconds % 60)}`;
}

/** The scoreboard's line about the match: "crossfire · 6:42 left · first to 30". */
export function matchLine(map: string, { secondsLeft, fragLimit }: Suit["numbers"]): string {
  return [map, secondsLeft !== null && `${clockText(secondsLeft)} left`, fragLimit > 0 && `first to ${fragLimit}`]
    .filter(Boolean)
    .join(" · ");
}
