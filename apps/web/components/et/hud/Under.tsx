"use client";

// Right under the crosshair: what one can do here, who one looks at, and the XP one has just won.
import { useRef } from "react";
import type { HudParts } from "@/lib/et/hud/link";
import type { Source } from "@/lib/et/hud/source";
import { useSource } from "@/lib/et/hud/useSource";
import type { Live, TargetView } from "@/lib/et/hud/view";
import { RankIcon, SignIcon } from "../Signs";
import { Bar } from "./Bar";
import css from "./Middle.module.scss";
import { Hint, Work } from "./Prompt";
import { useLive } from "./useLive";

export function Under({ parts }: { parts: Pick<HudParts, "prompt" | "target" | "gains" | "live"> }) {
  const prompt = useSource(parts.prompt);
  const target = useSource(parts.target);
  const works = prompt?.shows === "ring";
  return (
    <>
      {works && <Work prompt={prompt} live={parts.live} />}
      <div className={css.under} data-works={works || undefined}>
        {target && !works && <Target target={target} live={parts.live} />}
        {prompt && !works && <Hint prompt={prompt} live={parts.live} />}
        <Gains parts={parts} />
      </div>
    </>
  );
}

function Target({ target: { name, sign, rank, side, health }, live }: { target: TargetView; live: Source<Live> }) {
  const line = useRef<HTMLDivElement>(null);
  const last = useRef("");
  useLive(() => {
    const next = live.get().look.toFixed(2);
    if (!line.current || (next === last.current && line.current.style.opacity)) return;
    line.current.style.opacity = last.current = next;
  }, live);
  return (
    <div ref={line} className={css.target} data-side={side ?? undefined}>
      <p>
        <SignIcon sign={sign} size={16} />
        {rank && <RankIcon level={rank.level} size={12} label={rank.name} />}
        <b>{name}</b>
      </p>
      {health !== null && <Bar share={health} className={css.health} />}
    </div>
  );
}

function Gains({ parts }: { parts: Pick<HudParts, "gains"> }) {
  return useSource(parts.gains).map(({ key, name, points, reason }) => (
    <p key={key} className={css.gain}>
      +{points} {name}
      {reason && <span>{reason}</span>}
    </p>
  ));
}
