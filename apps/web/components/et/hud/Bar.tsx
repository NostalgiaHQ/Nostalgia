"use client";

// A bar in one of the HUD's corners. Its filled part is only scaled, so a bar that moves with every picture (LiveBar)
// costs no layout.
import { useRef } from "react";
import type { Source } from "@/lib/et/hud/source";
import type { Live } from "@/lib/et/hud/view";
import css from "./Bar.module.scss";
import { useLive } from "./useLive";

export interface BarLook {
  /** Stands and fills from below; else it lies and fills from the left. */
  upright?: boolean;
  thin?: boolean;
  tone?: "low" | "ready" | "soft" | "air" | "shield" | undefined;
  className?: string | undefined;
}

const filled = (share: number, upright: boolean): string => {
  const part = Math.round(Math.min(1, Math.max(0, share)) * 500) / 500;
  return upright ? `scale(1, ${part})` : `scale(${part}, 1)`;
};
const looks = ({ upright, thin, tone, className = "" }: BarLook) => ({
  className: `${css.bar} ${className}`,
  "data-upright": upright || undefined,
  "data-thin": thin || undefined,
  "data-tone": tone,
});

/** The number stands beside it, so a screen reader passes over the bar. */
export const Bar = ({ share, ...look }: BarLook & { share: number }) => (
  <i {...looks(look)} aria-hidden="true">
    <b style={{ transform: filled(share, look.upright ?? false) }} />
  </i>
);

export function LiveBar({ live, of, ...look }: BarLook & { live: Source<Live>; of: (live: Live) => number }) {
  const bar = useRef<HTMLElement>(null);
  const last = useRef("");
  useLive(() => {
    const next = filled(of(live.get()), look.upright ?? false);
    if (!bar.current || (next === last.current && bar.current.style.transform)) return;
    bar.current.style.transform = last.current = next;
  }, live);
  return (
    <i {...looks(look)} aria-hidden="true">
      <b ref={bar} />
    </i>
  );
}
