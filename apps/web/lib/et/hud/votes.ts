// Calling a vote: what a player can ask everybody for, in the look of the voice menu. The original's menu offers more; a
// row is here only where our server may allow it (apps/server/src/games/et/options.ts), so never a kick, and only while
// this one does.
import { openVote } from "./asks";
import type { MapName } from "./maps";
import { type Match, ownSide } from "./match";
import { GAME, isOver } from "./numbers";
import { callVoteOrder, type VoteCall } from "./orders";
import { whole } from "./text";
import type { ListRow, ListView } from "./view";
import { digit, openRow } from "./voice";

/** What the server says no to, as bits of its rule `voteFlags` (CV_SVF_* in the game's menudef.h). */
const NO: Readonly<Record<Exclude<VoteCall, "startmatch">, number>> = {
  map: 1 << 3,
  matchreset: 1 << 4,
  shuffleteams: 1 << 8,
  shuffleteams_norestart: 1 << 9,
  swapteams: 1 << 10,
  surrender: 1 << 17,
  maprestart: 1 << 21,
  cointoss: 1 << 22,
};
const EVERY = Object.values(NO).reduce((all, one) => all | one, 0);

/** The server's word on each vote. Without one, no vote is on. */
const flagsOf = (state: Match): number => (state.rules.voteflags ? whole(state.rules.voteflags, EVERY) : EVERY);

/** Those one can call now, in the order of the list. */
function callable(state: Match): readonly VoteCall[] {
  const flags = flagsOf(state);
  if ((flags & EVERY) === EVERY) return [];
  const allowed = (call: keyof typeof NO) => (flags & NO[call]) === 0;
  const phase = state.numbers?.gameState;
  const again = (["matchreset", "maprestart"] as const).find(allowed);
  const calls: (VoteCall | false | undefined)[] = [
    // It has no rule of its own, and only helps while the match waits for everybody's word.
    (phase === GAME.warmup || phase === GAME.waiting) && "startmatch",
    allowed("map") && otherMaps(state).length > 0 && "map",
    // Without campaigns the two do the same.
    again,
    allowed("shuffleteams") && "shuffleteams",
    allowed("shuffleteams_norestart") && phase === GAME.playing && "shuffleteams_norestart",
    allowed("swapteams") && "swapteams",
    allowed("surrender") && phase === GAME.playing && "surrender",
    allowed("cointoss") && "cointoss",
  ];
  return calls.filter((call) => typeof call === "string");
}

/** Whether one can call a vote: now, once the one that is on has ended, or not at all here. A side is needed, and a match. */
export function voteState(state: Match): "now" | "on" | null {
  const { numbers } = state;
  if (!numbers || isOver(numbers) || !ownSide(state) || callable(state).length === 0) return null;
  return openVote(state) ? "on" : "now";
}

const ROWS: Readonly<Record<Exclude<VoteCall, "map">, readonly [text: string, more: string]>> = {
  startmatch: ["Start the match now", ""],
  matchreset: ["Start the match again", ""],
  maprestart: ["Start the match again", ""],
  shuffleteams: ["Mix the sides", "and start again"],
  shuffleteams_norestart: ["Mix the sides", "and play on"],
  swapteams: ["Change the sides", "and start again"],
  surrender: ["Give up the match", "your side only"],
  cointoss: ["Toss a coin", ""],
};
const row = (n: number, text: string, more: string, order: string): ListRow => ({
  key: digit(n),
  letter: "",
  sign: null,
  text,
  more,
  locked: false,
  act: { is: "send", orders: [order] },
});

const otherMaps = ({ maps, rules }: Match): readonly MapName[] =>
  maps.filter(({ file }) => file !== rules.mapname?.toLowerCase());

/** Maps on one page of the list: the ninth row turns it. */
const PAGE = 8;
function mapList(state: Match, page: number): ListView {
  const maps = otherMaps(state);
  const pages = Math.max(1, Math.ceil(maps.length / PAGE));
  const at = page % pages;
  const rows = maps
    .slice(at * PAGE, (at + 1) * PAGE)
    .map(({ file, title }, n) => row(n, title, "", callVoteOrder("map", file)));
  if (pages > 1) rows.push(openRow(PAGE, "", "More", `map:${at + 1}`));
  return { opens: "vote", title: "Another map", to: "a vote", rows, back: "calls" };
}

/** A list by its name: "calls" opens it, "map:1" is the second page of the maps. */
export function votesView(state: Match, id: string): ListView {
  const [name, page] = id.split(":");
  if (name === "map") return mapList(state, Number(page) || 0);
  return {
    opens: "vote",
    title: "Call a vote",
    to: "for everybody",
    rows: callable(state).map((call, n) =>
      call === "map" ? openRow(n, "", "Another map", "map") : row(n, ...ROWS[call], callVoteOrder(call)),
    ),
    back: null,
  };
}
