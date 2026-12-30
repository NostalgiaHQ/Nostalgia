"use client";

// The ring round the crosshair that closes as the tau cannon gets ready again (design/half-life-instagib.html, H3). The
// crosshair (SuitAim.tsx) stays under it.
import { useState } from "react";
import { type Cooldown, timesCannon } from "@/lib/game/halflife/cannon";
import { HIDE } from "@/lib/game/halflife/client";
import type { Suit } from "@/lib/game/halflife/state";
import type { Store } from "@/lib/game/match/store";
import { useStore } from "@/lib/game/match/useMatch";
import css from "./Suit.module.scss";

const RADIUS = 38;

/** One wait. It joins the wait where it is by now, and each has its own element, so each starts its animation anew. */
function Closing({ from, until }: Cooldown) {
  const [style] = useState(() => ({
    animationDuration: `${until - from}ms`,
    animationDelay: `${Math.min(0, from - Date.now())}ms`,
  }));
  return (
    <>
      <circle
        className={css.aimRing}
        style={style}
        cx="50"
        cy="50"
        r={RADIUS}
        pathLength="1"
        transform="rotate(-90 50 50)"
      />
      <circle className={css.aimDot} style={style} cx="50" cy="50" r="5" />
    </>
  );
}

/** Ready from the start: a wait that is long over. */
const READY: Cooldown = { from: 0, until: 1 };

export function CannonRing({ suit }: { suit: Store<Suit> }) {
  const shown = useStore(suit, (s) => timesCannon(s) && (s.numbers.hidden & HIDE.weapons) === 0);
  const cooldown = useStore(suit, (s) => s.cannon) ?? READY;
  if (!shown) return null;
  return (
    <svg className={css.aim} viewBox="0 0 100 100" aria-hidden="true">
      <circle className={css.ringOff} cx="50" cy="50" r={RADIUS} />
      <Closing key={cooldown.until} {...cooldown} />
    </svg>
  );
}
