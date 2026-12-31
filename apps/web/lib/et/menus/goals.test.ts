import { expect, it } from "vitest";
import type { GoalView } from "@/lib/et/hud/view";
import { goalsInOrder } from "./goals";

const goal = (number: number, counts: boolean, state: GoalView["state"] = "open"): GoalView => ({
  number,
  name: `Goal ${number}`,
  sign: "wall",
  state,
  counts,
  verb: "",
  text: "",
  step: "",
  at: null,
});

it("keeps the map's own order, whatever is to do now, with what only helps at the end", () => {
  const goals = [goal(3, true, "now"), goal(1, true, "done"), goal(0, false), goal(2, false), goal(4, true)];
  expect(goalsInOrder(goals).map(({ number }) => number)).toEqual([1, 3, 4, 2, 0]);
});
