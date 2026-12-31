// The scoreboard's rows: the game's player list (names, pings) with sides, classes and scores from the server. Pure.
import type { PlayerInfo } from "../engine/players";
import { type Row, scoreRows } from "../match/scoreboard";
import type { MatchState } from "../match/state";
import { type Side, TEAM } from "./classes";
import { className, type Front, isCarrying } from "./state";

export type FrontRow = Row & { soldier: string; flags: number; carrying: boolean };
export type FrontTeam = { side: Side; name: string; score: number; rows: readonly FrontRow[] };
export type FrontBoard = { teams: readonly FrontTeam[]; spectators: Row[] };

export const SIDE_NAMES: Readonly<Record<Side, string>> = { 1: "Allies", 2: "Axis" };

/** Flags first, as they win rounds; then kills, then fewer deaths. */
const byWorth = (a: FrontRow, b: FrontRow) =>
  b.flags - a.flags || b.frags - a.frags || a.deaths - b.deaths || a.index - b.index;

export function frontBoard(info: readonly PlayerInfo[], state: MatchState, front: Front): FrontBoard {
  const { T, CT, spectators } = scoreRows(info, state.players, state.adminBadges);
  const team = (side: Side, rows: readonly Row[], score: number): FrontTeam => ({
    side,
    name: side === TEAM.allies && front.british ? "British" : SIDE_NAMES[side],
    score,
    rows: rows
      .map((row): FrontRow => {
        const standing = front.standings[row.index];
        return {
          ...row,
          soldier: className(standing?.playerClass ?? 0),
          flags: standing?.flags ?? 0,
          carrying: standing !== undefined && isCarrying(standing),
        };
      })
      .sort(byWorth),
  });
  return { teams: [team(TEAM.allies, T, state.teams.T), team(TEAM.axis, CT, state.teams.CT)], spectators };
}
