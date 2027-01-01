"use client";

// The small parts Tower Defence's screens share.
import { type CSSProperties, useEffect, useState } from "react";
import type { Pictures } from "@/lib/game/model/pictures";
import { type FaceKind, useFace } from "./faces";
import css from "./Td.module.scss";

export const money = (n: number) => `$${n.toLocaleString("en-US")}`;

/** A creature or a turret. Frost is the gun in blue, as it glows in the game. */
export function Face({
  kind,
  pictures,
  size,
}: {
  kind: FaceKind;
  pictures: Pick<Pictures, "model"> | undefined;
  /** Its side, in the HUD's designed pixels. */
  size: number;
}) {
  const url = useFace(pictures, kind);
  return (
    <span className={css.face} style={{ "--side": size } as CSSProperties} data-kind={kind} aria-hidden="true">
      {url && <img src={url} alt="" />}
    </span>
  );
}

export const Gem = () => (
  <svg className={css.icon} viewBox="0 0 20 20" aria-hidden="true">
    <path fill="currentColor" d="M10 0 17 8 10 20 3 8z" />
    <path fill="#fff" opacity=".55" d="M10 0 12 8 10 20 8 8z" />
  </svg>
);
export const ClockIcon = () => (
  <svg className={css.icon} viewBox="0 0 20 20" aria-hidden="true">
    <path
      fill="currentColor"
      d="M10 1a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 2.4a6.6 6.6 0 1 1 0 13.2 6.6 6.6 0 0 1 0-13.2zM9 5.5V11l4 2.4 1-1.7-3-1.8V5.5z"
    />
  </svg>
);

/** Redraws a few times a second, for what depends on the time. */
export function useNow(every: number, on = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [every, on]);
  return now;
}
