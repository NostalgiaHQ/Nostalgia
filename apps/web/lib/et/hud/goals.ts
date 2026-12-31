// The match's objectives: the map's own texts, what is done, where each is, and what the player's class does about it.
import { type ClassName, classOf, otherSide, type Side } from "./classes";
import { CS, type Outcome, readStates, type Spot } from "./config";
import { deedAt, defender, knownOf } from "./known";
import { type Match, ownSide } from "./match";
import { placeSign, stepFor, VERBS } from "./steps";
import { whole } from "./text";
import type { GoalsView, GoalView } from "./view";

/** The place of a side's main objective, as the server names it. */
export function mainSpot(state: Match, side: Side): Spot | null {
  const entity = whole(state.strings.get(side === "axis" ? CS.axisMain : CS.alliesMain), -1);
  return entity < 0 ? null : (state.spots.find((spot) => spot.entity === entity) ?? null);
}

export const outcomes = (state: Match, side: Side): readonly Outcome[] =>
  readStates(state.strings.get(CS.states) ?? "", side);

/** An objective's text without its first line, which only says how much it counts. */
function goalText(lines: readonly string[]): { text: string; primary: boolean } {
  const [first = ""] = lines;
  const titled = lines.length > 1 && first.endsWith(":");
  return { text: (titled ? lines.slice(1) : lines).join(" "), primary: titled && /^primary/i.test(first) };
}
/** A command post is two objectives at one place: to build one's own, and to see that the others don't. */
const HINDERS = /^(prevent|stop|keep)\b/i;
const LONGEST_NAME = 44;
/** Without a place the text is the name: "Capture the Old City". */
function named(text: string): string {
  const short = text.replace(/[.!]$/, "");
  return short.length <= LONGEST_NAME ? short : `${short.slice(0, LONGEST_NAME - 1).trimEnd()}…`;
}

export function goalsView(state: Match, of: Side | "watch" = ownSide(state) ?? "watch"): GoalsView {
  const { map } = state;
  const side = of === "watch" ? otherSide(defender(state)) : of;
  const states = outcomes(state, side);
  const main = mainSpot(state, side);
  const cls: ClassName = classOf(state.numbers?.class ?? 0) ?? "soldier";
  const goals = (map?.objectives ?? []).map((lines, i): GoalView => {
    const number = i + 1;
    const { text, primary } = goalText(lines[side]);
    const spots = state.spots.filter(({ objectives }) => objectives.includes(number));
    // "Escort the tank past the barriers" stands for the tank and for each barrier.
    const spot = spots.find(({ vehicle }) => vehicle) ?? spots[0] ?? null;
    const outcome = states[i] ?? null;
    const known = spot ? knownOf(state, spot, side) : {};
    const there = spot && outcome !== "done" ? deedAt(state, spot, side, outcome, known) : "none";
    const deed = there === "build" && HINDERS.test(text) ? "defend" : there;
    return {
      number,
      sign: spot ? placeSign(spot.name, spot) : "flag",
      name: spot?.name || named(text),
      text,
      state: outcome ?? (spot !== null && spot === main ? "now" : "open"),
      counts: spot?.main ?? primary,
      verb: VERBS[deed],
      step: of === "watch" ? "" : stepFor(deed, cls, known.mark?.satchel),
      at: spot && { x: spot.x, y: spot.y, z: spot.z },
    };
  });
  return {
    map: map?.title ?? "",
    task: map?.briefing[of] ?? "",
    // The one to do now, then those that count, then what is useful, each in the map's own order.
    goals: goals.toSorted(
      (a, b) =>
        Number(b.counts) - Number(a.counts) ||
        Number(b.state === "now") - Number(a.state === "now") ||
        a.number - b.number,
    ),
  };
}
