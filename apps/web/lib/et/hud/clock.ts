// The top middle: the match's time and the seconds to the next reinforcements of the own side.
import { SIDES } from "./classes";
import { type Match, ownSide } from "./match";
import { BODY, GAME, type HudNumbers, isOver, isWaiting } from "./numbers";
import { count, throughOther } from "./pieces";
import { whole } from "./text";
import type { ClockView } from "./view";

/** 754 is "12:34". */
export const asClock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** The match waits for its players: each says when they are ready. One who sees another's game would see that one's word. */
const readyNow = (state: Match, n: HudNumbers): boolean | null => {
  const asks = (n.gameState === GAME.warmup && n.warmupAt <= n.time) || n.gameState === GAME.waiting;
  if (!asks || !ownSide(state) || (throughOther(n) && !isWaiting(n))) return null;
  return (n.entityFlags & BODY.ready) !== 0;
};

export function clockView(state: Match): ClockView {
  const n = state.numbers;
  const minutes = Number(state.rules.timelimit ?? 0);
  const of = minutes > 0 ? Math.round(minutes * 60) : null;
  const none: ClockView = { phase: "early", left: null, of, words: "", waves: [], ready: null };
  if (!n) return none;
  const own = ownSide(state);
  const left = { axis: n.reinfAxis, allies: n.reinfAllies };
  // The engine says -1 for the enemy's: only one who watches knows both.
  const waves = (own ? [own] : SIDES).filter((side) => left[side] >= 0).map((side) => ({ side, left: left[side] }));
  const time = n.roundLeft < 0 ? null : n.roundLeft;
  if (n.paused) return { phase: "paused", left: time, of, words: "The match is paused", waves, ready: null };
  if (isOver(n)) return { ...none, phase: "over" };
  if (n.gameState === GAME.playing) return { phase: "play", left: time, of, words: "", waves, ready: null };
  if (n.warmupAt > n.time)
    return { ...none, left: Math.ceil((n.warmupAt - n.time) / 1000), words: "The match starts in" };
  // While it waits for players the server tells how many are missing here.
  const missing = whole(state.rules.g_mingameclients);
  const waits: ClockView = { ...none, ready: readyNow(state, n) };
  return missing > 0 && n.gameState !== GAME.countdown
    ? { ...waits, phase: "waits", words: `Waits for ${count(missing, "more player")}` }
    : { ...waits, words: "The match starts soon" };
}
