// The order a map's objectives are read in.
import type { GoalView } from "@/lib/et/hud/view";

/** One that is not in the map's own list comes after those that are. */
const placeOf = ({ number }: GoalView) => number || Number.MAX_SAFE_INTEGER;

/** As the map counts them: those that decide the match, then what helps. Nothing moves when one is done. */
export const goalsInOrder = (goals: readonly GoalView[]): readonly GoalView[] =>
  goals.toSorted((a, b) => Number(b.counts) - Number(a.counts) || placeOf(a) - placeOf(b));
