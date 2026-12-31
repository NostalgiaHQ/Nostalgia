"use client";

// The crosshair: four short lines that go apart as the aim gets unsteady. Over somebody of the own side it is a cross
// that lies on its side, in the side's colour: don't shoot.
import { useRef } from "react";
import type { HudParts } from "@/lib/et/hud/link";
import { useSource } from "@/lib/et/hud/useSource";
import css from "./Middle.module.scss";
import { useLive } from "./useLive";

/** How far the lines are from the middle when the aim is steady, and how much further they go. */
const NEAR = 12;
const FURTHER = 16;

export function Crosshair({ parts }: { parts: Pick<HudParts, "crosshair" | "own" | "live"> }) {
  const { friend, cannot } = useSource(parts.crosshair);
  const side = useSource(parts.own)?.side;
  const cross = useRef<HTMLElement>(null);
  const last = useRef(-1);
  useLive(() => {
    const gap = Math.round((NEAR + FURTHER * parts.live.get().spread) * 2) / 2;
    if (!cross.current || (gap === last.current && cross.current.style.getPropertyValue("--gap"))) return;
    last.current = gap;
    cross.current.style.setProperty("--gap", `${gap}px`);
  }, parts.live);
  return (
    <>
      <i
        ref={cross}
        className={css.cross}
        data-friend={friend || undefined}
        data-side={side ?? undefined}
        data-cannot={cannot || undefined}
        aria-hidden="true"
      >
        <b />
        <b />
        <b />
        <b />
      </i>
      {cannot && <p className={css.cannot}>Not while you lie down</p>}
    </>
  );
}
