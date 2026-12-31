// How one goes through the questions of joining: what a digit picks, what a pick changes and where it leads, and what
// came of it once it was sent. The questions and their choices are lib/et/hud/join.ts's.
import { ownSide, type Match } from "../hud/match";
import { joinView, refusalSince } from "../hud/join";
import { firstPicks } from "../hud/joinRules";
import { PAGE_KEYS } from "../keys";
import type { Joined } from "../setup";
import { type JoinStep, JOIN_STEPS, type JoinView, type Picks } from "../hud/view";
import { nameAt } from "./keys";

/**
 * Where joining begins. Somebody new is asked for the side first, with what they joined as the last time picked already
 * (`last`); on a side, `step` opens one question, and null the class.
 */
export function beginJoin(
  state: Match,
  step: JoinStep | null = null,
  last: Joined | null = null,
): { step: JoinStep; picks: Picks } {
  const picks = firstPicks(state);
  if (ownSide(state)) return { step: step ?? "class", picks };
  return { step: "side", picks: last ? { ...picks, ...last } : picks };
}

/** What to keep of the choice for the next time. A starting place is a map's own. */
export const lastJoined = ({ side, cls, first, second }: Picks): Joined => ({ side, cls, first, second });

/** One choice of one question. */
export type JoinPick =
  | { of: "side"; side: Picks["side"] }
  | { of: "class"; cls: Picks["cls"] }
  | { of: "first" | "second" | "start"; id: number };

interface Offered {
  pick: JoinPick;
  /** Why it can't be picked; empty: it can. */
  locked: string;
}
const offers = (view: JoinView, step: JoinStep): Offered[] => {
  switch (step) {
    case "side":
      return view.sides.map(({ side, locked }) => ({ pick: { of: "side", side }, locked }));
    case "class":
      return view.classes.map(({ cls, locked }) => ({ pick: { of: "class", cls }, locked }));
    case "weapon":
      return [
        ...view.firsts.map(({ id, locked }): Offered => ({ pick: { of: "first", id }, locked })),
        ...view.seconds.map(({ id, locked }): Offered => ({ pick: { of: "second", id }, locked })),
      ];
    case "start":
      return view.starts.map(({ id, locked }) => ({ pick: { of: "start", id }, locked }));
  }
};

/** What a digit picks in a question; null: nothing, or something that is locked. */
export function pickOf(view: JoinView, step: JoinStep, key: string): JoinPick | null {
  const offered = /^\d$/.test(key) ? offers(view, step)[Number(key) - 1] : undefined;
  return offered && !offered.locked ? offered.pick : null;
}

/** The second weapons one may take: with one there is nothing to choose. */
export const freeSeconds = (view: JoinView): number => view.seconds.filter(({ locked }) => !locked).length;

/** The wish with this pick. A class starts with its own weapon, and a side with the place the game gives. */
export function withPick(picks: Picks, pick: JoinPick): Picks {
  switch (pick.of) {
    case "side":
      return pick.side === picks.side ? picks : { ...picks, side: pick.side, start: 0 };
    case "class":
      return pick.cls === picks.cls ? picks : { ...picks, cls: pick.cls, first: 0 };
    default:
      return { ...picks, [pick.of]: pick.id };
  }
}

/** The question a pick leads to. */
function stepAfter(view: JoinView, pick: JoinPick): JoinStep {
  switch (pick.of) {
    case "side":
      return pick.side === "watch" ? "side" : "class";
    case "class":
      return "weapon";
    case "first":
      return freeSeconds(view) > 1 ? "weapon" : "start";
    case "second":
    case "start":
      return "start";
  }
}
/** The wish with this pick, and the question it leads to. Which second weapons there are depends on the first one picked. */
export function afterPick(
  state: Match,
  step: JoinStep,
  before: Picks,
  pick: JoinPick,
): { step: JoinStep; picks: Picks } {
  const picks = withPick(before, pick);
  return { step: stepAfter(joinView(state, step, picks), pick), picks };
}
/** The question before, or null at the first one. */
const stepBefore = (step: JoinStep): JoinStep | null => JOIN_STEPS[JOIN_STEPS.indexOf(step) - 1] ?? null;

/** What a key does in the questions. taken: nothing, and nobody else hears it. Null: it is not theirs. */
export type JoinAct =
  | { does: "pick"; pick: JoinPick }
  | { does: "step"; step: JoinStep }
  | { does: "close" | "join" | "taken" }
  | null;
const TAKEN: JoinAct = { does: "taken" };

/** The key that opened the questions shuts them. */
const OPENER = nameAt(PAGE_KEYS.join);

interface Pressed {
  key: string;
  /** The key is held: the keyboard says it again and again. */
  repeat: boolean;
}
/** `closes`: one can go back to the match. `other`: a button has the focus that Enter presses. */
export function joinAct(
  view: JoinView,
  { key, repeat }: Pressed,
  { closes, other }: { closes: boolean; other: boolean },
): JoinAct {
  const digit = /^\d$/.test(key);
  // One press answers one question.
  if (repeat) return digit || key === "Enter" || key === "Backspace" || key === OPENER ? TAKEN : null;
  if (digit) {
    const pick = pickOf(view, view.step, key);
    return pick ? { does: "pick", pick } : TAKEN;
  }
  if (key === "Backspace") {
    const step = stepBefore(view.step);
    return step ? { does: "step", step } : TAKEN;
  }
  if (key === OPENER) return closes ? { does: "close" } : null;
  return key === "Enter" && !other ? { does: "join" } : null;
}

/** The server tells within a snapshot or two. Later than this nothing more will come. */
export const ANSWER_MS = 4000;
/** What came of a wish that was sent. */
export type Answer = { is: "waits" } | { is: "done" } | { is: "refused"; said: string };

/** `since`: the key of the server's last line before the wish went out. `waited`: milliseconds from then. */
export function answerTo(state: Match, picks: Picks, since: number, waited: number): Answer {
  const said = refusalSince(state, since);
  if (said) return { is: "refused", said };
  // Nothing left to send: the server has it all.
  if (joinView(state, "side", picks).go.orders.length === 0) return { is: "done" };
  if (waited < ANSWER_MS) return { is: "waits" };
  const on = ownSide(state) ?? "watch";
  // On the side one asked for: a detail the server counts otherwise is not worth holding the player back.
  return on === picks.side ? { is: "done" } : { is: "refused", said: "The server has not answered. Try again." };
}
