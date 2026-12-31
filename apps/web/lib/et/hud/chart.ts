// The large map while its key is held.
import { clockView } from "./clock";
import { goalsView } from "./goals";
import { gridOf } from "./map";
import type { Match } from "./match";
import { isOver } from "./numbers";
import { pictureView, thingsOf } from "./things";
import type { ChartView } from "./view";

export function chartView(state: Match): ChartView | null {
  const n = state.numbers;
  if (!n || isOver(n)) return null;
  const { map } = state;
  return {
    title: map?.title ?? "",
    picture: pictureView(state),
    grid: map?.bounds ? gridOf(map.bounds) : null,
    things: thingsOf(state, true),
    goals: goalsView(state),
    clock: clockView(state),
  };
}
