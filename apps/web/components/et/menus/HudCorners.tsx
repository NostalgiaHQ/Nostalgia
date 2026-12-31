"use client";

// The player's numbers and their weapon, which stay in the HUD's corners under the large map: the rest of the HUD hides
// while it is open.
import { type CSSProperties, useRef } from "react";
import type { HudParts } from "@/lib/et/hud/link";
import { Arms } from "../hud/Arms";
import { Own } from "../hud/Own";
import { useStage } from "../hud/useStage";
import css from "./HudCorners.module.scss";

export function HudCorners({ parts }: { parts: HudParts }) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useStage(root);
  return (
    <div ref={root} className={css.corners} style={{ "--k": stage.scale } as CSSProperties}>
      <div className={css.own}>
        <Own parts={parts} />
      </div>
      <div className={css.arms}>
        <Arms parts={parts} />
      </div>
    </div>
  );
}
