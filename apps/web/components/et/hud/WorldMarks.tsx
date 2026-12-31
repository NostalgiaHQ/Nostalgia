"use client";

// The signs over the picture at the places of near objectives: "Blow up, 18 m". They move with every picture, so their
// places are written by ref (lib/et/hud/world.ts has the maths).
import { useRef } from "react";
import { clearOf, cornersOf, onAim } from "@/lib/et/hud/clearOf";
import type { HudParts } from "@/lib/et/hud/link";
import { useSource } from "@/lib/et/hud/useSource";
import { worldMarks } from "@/lib/et/hud/world";
import { SignIcon } from "../Signs";
import css from "./Middle.module.scss";
import { glassReach } from "./optics";
import { useLive } from "./useLive";
import type { Stage } from "./useStage";

/** A sign far away is a little smaller. */
const LEAST = 0.85;

interface Props {
  parts: Pick<HudParts, "world" | "live" | "fireteam" | "talk" | "ask" | "sight">;
  stage: Stage;
}
export function WorldMarks({ parts, stage }: Props) {
  const mates = useSource(parts.fireteam)?.mates.length ?? null;
  const lines = useSource(parts.talk).length;
  const asks = useSource(parts.ask) !== null;
  const things = useSource(parts.world);
  const sight = useSource(parts.sight)?.kind;
  const signs = useRef(new Map<string, HTMLElement>());
  useLive(() => {
    const corners = cornersOf({ mates, lines, asks });
    const reach = glassReach(sight, stage);
    const seen = ({ left, top }: { left: number; top: number }) =>
      reach === null || Math.hypot(left - stage.width / 2, top - stage.height / 2) < reach;
    const marks = new Map(worldMarks(things, parts.live.get(), stage).map((mark) => [mark.key, mark]));
    for (const [key, el] of signs.current) {
      const mark = marks.get(key);
      el.hidden = !mark || !seen(mark);
      if (!mark || el.hidden) continue;
      const place = clearOf(mark, stage, corners, stage.scale);
      const { left, top } = place;
      el.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
      el.style.setProperty("--near", String(Math.max(LEAST, Math.round(mark.scale * 50) / 50)));
      el.toggleAttribute("data-aside", mark.aside);
      el.toggleAttribute("data-faint", onAim(place, stage, stage.scale));
      const text = el.querySelector("b")!;
      if (text.textContent !== mark.text) text.textContent = mark.text;
    }
  }, parts.live);
  return (
    <div className={css.world}>
      {things.map(({ key, sign, main, name }) => (
        <span
          key={key}
          ref={(el) => {
            if (el) signs.current.set(key, el);
            else signs.current.delete(key);
          }}
          data-main={main || undefined}
          hidden
        >
          <i>
            <SignIcon sign={sign} size={20} label={name} />
            <b />
          </i>
        </span>
      ))}
    </div>
  );
}
