// An OpenArena match as its HUD shows it. Its game code is Quake III Arena's with more in it, so the match is read as
// that one's (lib/quake3/hud/match.ts), and this adds what is different: a longer list of scores, and Elimination, whose
// rounds, and who is out of one, only its own server knows. Pure, so it is unit tested.
import type { OPENARENA_MODES } from "@nostalgia/protocol";
import type { HudGame } from "../../quake3/hud/game";
import {
  type HudState,
  initialHud,
  wantsScores as quakeWantsScores,
  withCommand,
  withConfig,
  withDeath,
  withScores,
  withSnap,
} from "../../quake3/hud/match";
import { plainText } from "../../quake3/hud/names";
import {
  CONFIG,
  GAME as QUAKE_GAME,
  info,
  number,
  readScores,
  type Rules,
  type ScoreLayout,
  type Side,
  words,
} from "../../quake3/hud/servertext";
import { MOVE, type Snap } from "../../quake3/hud/snap";

/** g_gametype. */
export const GAME = { ...QUAKE_GAME, elimination: 8 } as const;
export const isElimination = (rules: Rules | null): boolean => rules?.type === GAME.elimination;

type OpenArenaMode = (typeof OPENARENA_MODES)[number];
const MODES: Readonly<Record<number, OpenArenaMode>> = {
  [GAME.duel]: "oaduel",
  [GAME.team]: "oatdm",
  [GAME.flags]: "oactf",
  [GAME.elimination]: "oaelim",
};
/** The mode by the name every page knows it by. */
export const modeOf = (rules: Rules | null): OpenArenaMode => MODES[rules?.type ?? GAME.freeForAll] ?? "oaffa";

/** How a round of Elimination ended. `side` is null when nobody won it. */
export type RoundEnd = { id: number; at: number; side: Side | null; how: string };
export type Round = {
  /** When it starts, on the server's clock: until then no weapon fires. */
  starts: number;
  /** How long it is at most. */
  seconds: number;
  /** Seconds until then, from when everyone is back on the map. Null before that, and once it goes. */
  counts: number | null;
  /** Who is out of it. The rules tell it of both teams. */
  out: ReadonlySet<number>;
  /** How the last one ended, until the next counts down. */
  ended: RoundEnd | null;
};
export type ArenaState = HudState & {
  /** Elimination's round, once the server has said when it starts; null in every other mode. */
  round: Round | null;
};

/** Everyone is put back on the map this long before a round (elimination_activewarmup). */
export const BACK_MS = 5000;
/** The round's length when the server doesn't say. */
const ROUND_S = 120;
const NOBODY: ReadonlySet<number> = new Set();

const initial = (): ArenaState => ({ ...initialHud(), round: null });
/** Quake's own changes keep what they don't know. */
const on = (state: ArenaState, change: (state: HudState) => HudState): ArenaState => ({
  round: state.round,
  ...change(state),
});

const roundSeconds = (config: HudState["config"]): number =>
  number(info(config.get(CONFIG.rules) ?? "").get("elimination_roundtime")) || ROUND_S;

/** Whether a player is the server's own: it says how good each of those is. */
export const isBot = ({ config }: Pick<HudState, "config">, client: number): boolean =>
  number(info(config.get(CONFIG.players + client) ?? "").get("skill")) > 0;

/** The round under way or about to start, from 1. The server doesn't say, so it is counted by the rounds won. */
export const roundNumber = ({ first, second }: Pick<HudState, "first" | "second">): number =>
  (first ?? 0) + (second ?? 0) + 1;

function config(state: ArenaState, index: number, text: string): ArenaState {
  const next = on(state, (before) => withConfig(before, index, text));
  return index === CONFIG.reset ? { ...next, round: null } : next;
}

function snap(state: ArenaState, seen: Snap, now: number): ArenaState {
  const next = on(state, (before) => withSnap(before, seen, now));
  if (!isElimination(state.rules)) return next;
  // One who is out flies about until they look through a teammate's eyes, and is still on their team.
  if (seen.move === MOVE.spectator && next.phase === "dead") next.phase = "watching";
  if (!state.round || next.phase === "over") return next;
  const { starts, seconds } = state.round;
  const wait = starts - seen.time;
  const counts = wait > 0 && wait <= BACK_MS ? Math.ceil(wait / 1000) : null;
  const ended = counts === null ? state.round.ended : null;
  const out = counts === null || state.round.out.size === 0 ? state.round.out : NOBODY;
  const same = counts === state.round.counts && ended === state.round.ended && out === state.round.out;
  return {
    ...next,
    clock: Math.min(seconds, Math.max(0, Math.ceil(seconds + wait / 1000))),
    round: same ? state.round : { starts, seconds, counts, out, ended },
  };
}

/** Whether a round is being played, so that a death puts its player out. */
const playing = ({ round, snap: seen }: ArenaState): boolean =>
  round !== null && seen !== null && round.ended === null && seen.time >= round.starts;

function death(state: ArenaState, means: number, victim: number, by: number, now: number): ArenaState {
  const next = on(state, (before) => withDeath(before, means, victim, by, now));
  if (!state.round || !playing(state)) return next;
  return { ...next, round: { ...state.round, out: new Set(state.round.out).add(victim) } };
}

/** The answer to `score` has when the round starts before its list, and for each player at the end whether they are out. */
const LAYOUT: ScoreLayout = { first: 4, row: 15 };
function scores(state: ArenaState, args: readonly string[]): ArenaState {
  const rows = readScores(args, LAYOUT);
  const next = on(state, (before) => withScores(before, rows));
  if (!isElimination(state.rules)) return next;
  const out = rows
    .filter((_, i) => number(args[LAYOUT.first + (i + 1) * LAYOUT.row - 1]) !== 0)
    .map(({ client }) => client);
  return { ...next, round: { ...begin(state, number(args[3])), out: new Set(out) } };
}

const begin = ({ round, config: said }: ArenaState, starts: number): Round => ({
  seconds: roundSeconds(said),
  counts: null,
  out: NOBODY,
  ended: null,
  ...round,
  starts,
});

const other = (side: string): Side => (side === "red" ? "blue" : "red");
const named = (side: string) => (side === "red" ? "Red" : "Blue");
/** How the server says a round ended (g_elimination.c), with its own spelling. The first is a draw unless more comes. */
const ENDS: readonly [RegExp, (side: string) => Omit<RoundEnd, "id" | "at">][] = [
  [/^No teams eliminated\.$/, () => ({ side: null, how: "The time ran out" })],
  [/^(Red|Blue) Team eliminated!$/, (side) => ({ side: other(side), how: `${named(side)} is out` })],
  [/^(Red|Blue) team has most survivers!$/, (side) => ({ side: side as Side, how: "More players left" })],
  [/^(Red|Blue) team has more health left!$/, (side) => ({ side: side as Side, how: "More health left" })],
];
function endIn(said: string): Omit<RoundEnd, "id" | "at"> | null {
  for (const [pattern, end] of ENDS) {
    const found = pattern.exec(said);
    if (found) return end((found[1] ?? "").toLowerCase());
  }
  return null;
}

function command(state: ArenaState, line: string, now: number): ArenaState {
  const [name, ...args] = words(line);
  if (name === "scores") return scores(state, args);
  if (name === "elimination") {
    // Said at each step of a round. The list is asked for again, for one who was already out when the player came.
    return isElimination(state.rules) ? { ...state, round: begin(state, number(args[2])), stale: true } : state;
  }
  if (name === "print" && state.round) {
    const end = endIn(plainText(args[0] ?? ""));
    if (end) {
      const id = state.ids + 1;
      return { ...state, ids: id, round: { ...state.round, ended: { id, at: now, ...end } } };
    }
  }
  return on(state, (before) => withCommand(before, line, now));
}

const OURS: readonly number[] = Object.values(GAME);

export const OPENARENA: HudGame<ArenaState> = {
  initial,
  config,
  snap,
  death,
  command,
  ours: ({ live, rules }) => live && rules !== null && OURS.includes(rules.type),
  wantsScores: (state) => (isElimination(state.rules) ? state.live && state.stale : quakeWantsScores(state)),
};
