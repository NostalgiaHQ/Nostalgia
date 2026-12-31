"use client";

// The top middle: the match's time, and the seconds to the own side's next reinforcements. Who watches sees both sides'.
import { SIDE_NAMES, type Side } from "@/lib/et/hud/classes";
import { asClock } from "@/lib/et/hud/clock";
import type { HudParts } from "@/lib/et/hud/link";
import { useSource } from "@/lib/et/hud/useSource";
import type { ClockView } from "@/lib/et/hud/view";
import { Digits } from "../Digits";
import { SideIcon } from "../Signs";
import css from "./Corners.module.scss";
import { KeyAt, READY_KEYS } from "../Key";

export function Clock({ parts }: { parts: Pick<HudParts, "clock"> }) {
  const clock = useSource(parts.clock);
  const { phase, left, words, waves, ready } = clock;
  if (phase === "over") return null;
  // One side stands at the left of the time; the second, for who watches, at its right.
  const [first, second] = waves;
  return (
    <>
      {phase === "play" || phase === "paused" ? (
        <p className={css.times} role="timer">
          <Wave wave={first} />
          <b>{left === null ? "–:––" : <Digits of={asClock(left)} />}</b>
          <Wave wave={second} />
        </p>
      ) : null}
      {words && (
        <p className={css.words}>
          {words}
          {phase === "early" && left !== null && (
            <b>
              <Digits of={`${left} s`} />
            </b>
          )}
        </p>
      )}
      {ready !== null && <Ready ready={ready} />}
    </>
  );
}

const Wave = ({ wave }: { wave: ClockView["waves"][number] | undefined }) => (
  <span className={css.wave} data-side={wave?.side}>
    {wave && (
      <>
        <SideIcon side={wave.side} size={13} label={`${nameOf(wave.side)}, next start in`} />
        <Digits of={wave.left} />
      </>
    )}
  </span>
);
const nameOf = (side: Side) => `The ${SIDE_NAMES[side]}`;

const Ready = ({ ready }: { ready: boolean }) => (
  <p className={css.words}>
    <KeyAt at={ready ? READY_KEYS.not : READY_KEYS.ready} filled={!ready} />
    {ready ? "You are ready" : "Say that you are ready"}
  </p>
);
