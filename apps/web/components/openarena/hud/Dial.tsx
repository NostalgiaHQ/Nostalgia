// A gauge (design/openarena-hud.html, A Dials): a black face with cream marks, a scale that fills with colour, a thin
// second one inside it, and a needle. What it says goes in the middle, and for a screen reader beside it.
import type { CSSProperties, ReactNode } from "react";
import { arc, CENTRE, mark, turn } from "@/lib/openarena/hud/dial";
import { Face } from "../../quake3/hud/Face";
import css from "./Dial.module.scss";
import type { Part } from "./read";

export type Tone = "good" | "low" | "gold" | "red" | "blue" | "cream" | "hot" | "kind";

type DialProps = {
  /** Its width in the HUD's designed pixels. */
  size: number;
  /** How full it is, 0 to 1. */
  share: number;
  tone: Tone;
  /** The thin scale inside. */
  second?: number;
  /** Marks along the scale and a needle, for the ones that are read at a glance. */
  marks?: boolean;
  needle?: boolean;
  children?: ReactNode;
};

const MARKS = 10;
const TICKS = Array.from({ length: MARKS + 1 }, (_, i) => mark(i / MARKS, 56, i % 5 ? 52 : 49)).join("");

/** A player's face in the middle of their gauge. `small` leaves room for a second scale. */
export function DialFace({ small = false, link, head }: Part & { small?: boolean; head: string | undefined }) {
  return (
    <div className={css.face} data-small={small || undefined}>
      <Face link={link} head={head} />
    </div>
  );
}

export function Dial({ size, share, tone, second = 0, marks = false, needle = false, children }: DialProps) {
  return (
    <div className={css.dial} data-tone={tone} style={{ "--dial": size } as CSSProperties}>
      <svg viewBox="0 0 120 120" className={css.gauge} aria-hidden="true">
        <circle className={css.back} cx={CENTRE} cy={CENTRE} r="59" />
        {marks && <path className={css.ticks} d={TICKS} />}
        <path className={css.track} d={arc(44, 1)} />
        {share > 0 && <path className={css.fill} d={arc(44, share)} />}
        {second > 0 && <path className={css.second} d={arc(37, second)} />}
        {needle && <path className={css.needle} style={{ rotate: `${turn(share)}deg` }} d="M60 24l-4.5-22h9z" />}
      </svg>
      {children}
    </div>
  );
}
