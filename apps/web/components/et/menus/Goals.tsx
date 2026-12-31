"use client";

// The objectives beside the large map: what is done, what is to do now, and the map's own words for each. All texts are
// open where they fit, as one plays on under the map and has no cursor; else a digit opens one of them.
import { useLayoutEffect, useRef, useState } from "react";
import type { GoalView } from "@/lib/et/hud/view";
import { Key } from "../Key";
import css from "./Goals.module.scss";
import { Tile } from "./pieces";
import { GoalState } from "./Tasks";

interface Props {
  title: string;
  /** In order (goalsInOrder). */
  goals: readonly GoalView[];
  /** The one that is open; null: all are. */
  chosen: GoalView | null;
  /** Whether all texts fit. */
  onFit: (fits: boolean) => void;
  onOpen: (number: number) => void;
}
export function Goals({ title, goals, chosen, onFit, onOpen }: Props) {
  const list = useFit(goals.map(({ text, step }) => text || step).join("|"), chosen === null, onFit);
  const some = (counts: boolean) => goals.filter((goal) => goal.counts === counts);
  const rows = (of: readonly GoalView[]) => (
    <ul>
      {of.map((goal) => (
        <li key={`${goal.number} ${goal.name}`}>
          <Head goal={goal} digit={chosen && goals.indexOf(goal) + 1} open={chosen === goal} onOpen={onOpen} />
          {(!chosen || chosen === goal) && <p>{goal.text || goal.step}</p>}
        </li>
      ))}
    </ul>
  );
  if (goals.length === 0) return null;
  return (
    <aside ref={list} className={css.goals} aria-label="Objectives">
      <h2>{title}</h2>
      {rows(some(true))}
      {some(false).length > 0 && (
        <>
          <h3>Also useful</h3>
          {rows(some(false))}
        </>
      )}
    </aside>
  );
}

interface HeadProps {
  goal: GoalView;
  /** Null: its text shows anyway. */
  digit: number | null;
  open: boolean;
  onOpen: Props["onOpen"];
}
function Head({ goal, digit, open, onOpen }: HeadProps) {
  const inside = (
    <>
      {digit !== null && digit < 10 && <Key mute>{digit}</Key>}
      <Tile sign={goal.sign} size="small" now={goal.state === "now"} />
      <b>{goal.name}</b>
      <GoalState goal={goal} does />
    </>
  );
  if (digit === null) return <div className={css.head}>{inside}</div>;
  return (
    <button type="button" className={css.head} aria-expanded={open} onClick={() => onOpen(goal.number)}>
      {inside}
    </button>
  );
}

/**
 * Says whether the list fits with all its texts open. It is tried again for other texts and in another window; what was
 * too long stays as it is until then.
 */
function useFit(texts: string, allOpen: boolean, onFit: Props["onFit"]) {
  const list = useRef<HTMLElement>(null);
  const [room, setRoom] = useState(0);
  useLayoutEffect(() => {
    const page = list.current?.parentElement;
    if (!page) return;
    const observer = new ResizeObserver(() =>
      setRoom(Math.round(page.clientHeight / 8) * 1000 + Math.round(page.clientWidth / 8)),
    );
    observer.observe(page);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => onFit(true), [texts, room, onFit]);
  useLayoutEffect(() => {
    const el = list.current;
    if (allOpen && el && el.scrollHeight > el.clientHeight + 1) onFit(false);
  }, [allOpen, texts, room, onFit]);
  return list;
}
