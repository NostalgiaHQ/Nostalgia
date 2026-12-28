"use client";

// The suit's ring dials (design/half-life-hud.html, option C): health and suit power bottom left, with the flashlight
// beside them, and the ammunition of the weapon in hand bottom right.
import type { Dial } from "@/lib/game/halflife/arsenal";
import { ammoDials } from "@/lib/game/halflife/arsenal";
import { HIDE } from "@/lib/game/halflife/client";
import type { Suit } from "@/lib/game/halflife/state";
import type { MatchStore, Store } from "@/lib/game/match/store";
import { useMatch, useStore } from "@/lib/game/match/useMatch";
import css from "./Suit.module.scss";

const RADIUS = 45;
const ALL = 2 * Math.PI * RADIUS;
/** The ring runs from the lower left to the lower right: 270 of its 360 degrees. */
const RING = ALL * 0.75;
/** At or under this much health the dial turns red. */
export const LOW_HEALTH = 25;

function Ring({ dial, name, small, low }: { dial: Dial; name: string; small?: boolean; low?: boolean }) {
  return (
    <div
      className={`${css.dial} ${small ? css.dialSmall : ""} ${low ? css.dialLow : ""}`}
      role="img"
      aria-label={`${name}: ${dial.value} ${dial.label}`}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <g transform="rotate(135 50 50)">
          <circle className={css.ringOff} cx="50" cy="50" r={RADIUS} strokeDasharray={`${RING} ${ALL}`} />
          {dial.fill > 0 && <circle cx="50" cy="50" r={RADIUS} strokeDasharray={`${RING * dial.fill} ${ALL}`} />}
        </g>
      </svg>
      <div aria-hidden="true">
        <b>{dial.value}</b>
        <small>{dial.label}</small>
      </div>
    </div>
  );
}

function Flashlight({ suit }: { suit: Store<Suit> }) {
  const { on, battery } = useStore(suit, (s) => s.light);
  const hidden = useStore(suit, (s) => (s.numbers.hidden & HIDE.flashlight) !== 0);
  // Out of the way while it is off and full.
  if (hidden || (!on && battery >= 100)) return null;
  return (
    <div
      className={`${css.light} ${on ? css.lightOn : ""}`}
      role="img"
      aria-label={`Flashlight ${on ? "on" : "off"}, ${battery}% left`}
    >
      <svg viewBox="0 0 34 20" aria-hidden="true">
        <path d="M2 6h13l7-4h3v16h-3l-7-4H2z" />
        {on && <path d="M28 9h5v2h-5zM28 3l4-2 1 2-4 2zM28 17l4 2 1-2-4-2z" />}
      </svg>
      <i style={{ inlineSize: `${battery}%` }} />
    </div>
  );
}

export function Vitals({ store, suit }: { store: MatchStore; suit: Store<Suit> }) {
  const health = useMatch(store, (s) => s.hud.health);
  const armor = useMatch(store, (s) => s.hud.armor);
  const hidden = useStore(suit, (s) => (s.numbers.hidden & HIDE.health) !== 0);
  // Radiation takes it, whatever is left.
  const leaking = useStore(suit, (s) => s.round?.phase === "leak");
  return (
    <div className={css.dials}>
      {!hidden && (
        <>
          <Ring
            name="Health"
            low={leaking || health <= LOW_HEALTH}
            dial={{ value: health, label: "Health", fill: Math.min(1, health / 100) }}
          />
          <Ring name="Suit" small dial={{ value: armor, label: "Suit", fill: Math.min(1, armor / 100) }} />
        </>
      )}
      <Flashlight suit={suit} />
    </div>
  );
}

export function Ammunition({ suit }: { suit: Store<Suit> }) {
  const state = useStore(suit, (s) => s);
  if (state.numbers.hidden & HIDE.weapons) return null;
  const { main, second } = ammoDials(state);
  if (!main && !second) return null;
  return (
    <div className={css.dials}>
      {second && <Ring name="Second ammunition" small dial={second} />}
      {main && <Ring name="Ammunition" dial={main} low={main.value === 0} />}
    </div>
  );
}
