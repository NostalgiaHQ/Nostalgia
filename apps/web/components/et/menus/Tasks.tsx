// What is to do on the map, beside the starting places: a line for each objective with how far it is, and the text of the
// one that is open. The first tells what the side has to do, in the map's own words.
import { useState } from "react";
import type { GoalsView, GoalView } from "@/lib/et/hud/view";
import type { Sign } from "@/lib/et/hud/art";
import { goalsInOrder } from "@/lib/et/menus/goals";
import { SignIcon } from "../Signs";
import { Choices, Pick, stopOf, Tile } from "./pieces";
import css from "./Tasks.module.scss";

/** "done", "failed" or "now"; for the others what one does there. */
export function GoalState({ goal, does = false }: { goal: GoalView; does?: boolean }) {
  if (goal.state === "open")
    return does && goal.verb ? <small className={css.state}>{goal.verb.toLowerCase()}</small> : null;
  return (
    <small className={css.state} data-now={goal.state === "now" || undefined}>
      {goal.state === "done" && <SignIcon sign="tick" size={14} />}
      {goal.state === "failed" && <SignIcon sign="lost" size={14} />}
      {goal.state}
    </small>
  );
}

const TASK = "task";
export function Tasks({ goals, sign }: { goals: GoalsView; sign: Sign }) {
  const [open, setOpen] = useState(TASK);
  const keyOf = ({ number, name }: GoalView) => `${number} ${name}`;
  const order = goalsInOrder(goals.goals);
  const chosen = order.find((goal) => keyOf(goal) === open);
  const stop = stopOf([!chosen, ...order.map((goal) => goal === chosen)]);
  if (!goals.task && order.length === 0) return null;
  return (
    <div className={css.tasks}>
      <Choices label="Objectives" className={css.list}>
        <Pick on={!chosen} stops={stop === 0} onPick={() => setOpen(TASK)} className={css.task}>
          <Tile sign={sign} size="least" />
          <span>Your task</span>
        </Pick>
        {order.map((goal, i) => (
          <Pick
            key={keyOf(goal)}
            on={goal === chosen}
            stops={stop === i + 1}
            onPick={() => setOpen(keyOf(goal))}
            className={css.task}
          >
            <Tile sign={goal.sign} size="least" now={goal.state === "now"} />
            <span>{goal.name}</span>
            <GoalState goal={goal} />
          </Pick>
        ))}
      </Choices>
      <p>{chosen ? chosen.text || chosen.step : goals.task}</p>
    </div>
  );
}
