// The wait for the game, or for its next map: how far it is, in large numbers, and what comes after.
import { useEffect, useState } from "react";
import type { JoinView } from "@/lib/shared/join";
import { CheckIcon } from "../Icons";
import { type Speed, speedAt, timeLeft } from "../shared/progress";
import css from "./WaitPanel.module.scss";
import { waitOf } from "./waiting";

type Props = { view: JoinView; server: string; map: string | null; onCancel: () => void };

export function WaitPanel({ view, server, map, onCancel }: Props) {
  const { title, count, done, steps, note } = waitOf(view, server, map);
  const [speed, setSpeed] = useState<Speed | null>(null);
  const { files } = view;
  // What was here already came at once, so only the download counts for the speed.
  const come = files ? files.received - (files.total - files.download) : 0;
  useEffect(() => {
    if (count) setSpeed((last) => speedAt(last, Math.max(0, come), performance.now()));
  }, [count, come]);
  const left = count && files ? timeLeft(files.total - files.received, speed?.perSecond ?? 0) : "";
  return (
    <section className={css.wait} aria-label={title}>
      <p className={css.percent} aria-hidden="true">
        {done}%
      </p>
      <div className={css.rest}>
        <h2>{title}</h2>
        <p className={css.count}>
          <span>{count}</span>
          <span>{left}</span>
        </p>
        <div
          className={css.track}
          role="progressbar"
          aria-label={title}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={done}
        >
          <i style={{ inlineSize: `${done}%` }} />
        </div>
        <ol className={css.steps}>
          {steps.map(({ step, name, note: said, state }) => (
            <li key={step} data-state={state} aria-current={state === "now" ? "step" : undefined}>
              <i>{state === "done" && <CheckIcon />}</i>
              {name}
              {said && <span>{said}</span>}
            </li>
          ))}
        </ol>
        <div className={css.foot}>
          <p>{note}</p>
          <button type="button" className={css.button} onClick={onCancel}>
            {view.played ? "Leave" : "Cancel"}
          </button>
        </div>
      </div>
    </section>
  );
}
