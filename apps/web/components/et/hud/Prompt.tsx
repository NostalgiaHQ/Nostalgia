"use client";

// What the player can do where they stand, and how far it is. While they work, the ring takes the crosshair's place; what
// a thing has while nobody works at it is a small bar under the words, and one can still aim.
import { useRef } from "react";
import type { Source } from "@/lib/et/hud/source";
import type { Live, PromptView } from "@/lib/et/hud/view";
import { keyFor } from "@/lib/et/keys";
import { SignIcon } from "../Signs";
import { LiveBar } from "./Bar";
import { KeyAt, LeftButton, USE } from "../Key";
import css from "./Middle.module.scss";
import { useLive } from "./useLive";

export interface PromptProps {
  prompt: PromptView;
  live: Source<Live>;
}
const Press = ({ prompt: { action, bank } }: Pick<PromptProps, "prompt">) => {
  if (bank !== null) return <KeyAt at={keyFor(`weaponbank ${bank}`)} />;
  return action && (action === "use" ? <KeyAt at={USE} /> : <LeftButton />);
};
const workOf = (live: Live) => live.work;

export function Work({ prompt, live }: PromptProps) {
  const { sign, text, hint, action } = prompt;
  const step = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const last = useRef(-1);
  useLive(() => {
    const now = Math.round(workOf(live.get()) * 1000) / 10;
    if (!step.current || !ring.current || (now === last.current && ring.current.hasAttribute("stroke-dasharray")))
      return;
    last.current = now;
    ring.current.setAttribute("stroke-dasharray", `${now} 100`);
    step.current.setAttribute("aria-valuenow", String(Math.round(now)));
  }, live);
  return (
    <div ref={step} className={css.step} role="progressbar" aria-label={text}>
      <svg viewBox="0 0 64 64" style={{ width: 64, height: 64 }} aria-hidden="true">
        <circle cx="32" cy="32" r="27" />
        <circle ref={ring} cx="32" cy="32" r="27" pathLength="100" />
      </svg>
      <SignIcon sign={sign} size={26} className={css.tool} />
      <p>
        <b>{text}</b>
        {(hint || action) && (
          <span>
            {hint} <Press prompt={prompt} />
          </span>
        )}
      </p>
    </div>
  );
}

export const Hint = ({ prompt, live }: PromptProps) => (
  <div className={css.hint}>
    <p>
      <SignIcon sign={prompt.sign} size={18} />
      <b>{prompt.text}</b>
      {prompt.hint && <span>{prompt.hint}</span>}
      <Press prompt={prompt} />
    </p>
    {prompt.shows === "bar" && <LiveBar live={live} of={workOf} className={css.has} />}
  </div>
);
