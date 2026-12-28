"use client";

// Capture the Flag on the screen (design/half-life-ctf.html, H2 with C1 and C2): both flags on a line between the two
// bases under the clock, what just happened to them in the middle, and, for a carrier, edges that glow in the flag's
// colour and a line that says how to drop it.
import type { CSSProperties } from "react";
import type { PlayerSource } from "@/lib/game/engine/players";
import { carriedBy, type Flag, FLAG_TEAMS, flagPlace, flagSays, type FlagTeam } from "@/lib/game/halflife/flags";
import type { Suit } from "@/lib/game/halflife/state";
import type { Store } from "@/lib/game/match/store";
import { useStore } from "@/lib/game/match/useMatch";
import { useNow } from "./SuitRound";
import css from "./Suit.module.scss";

/** The seconds a dropped flag lies there on our servers: a whole ring round its sign. */
const RING_SECONDS = 30;

const nameFrom = (players: PlayerSource | undefined) => (player: number) =>
  players?.read().find((p) => p.index === player)?.name;

/** A flag as a sign: whole at home, an outline while somebody has it, lying down in a ring of seconds once dropped. */
function FlagSign({ flag, team }: { flag?: Flag; team: FlagTeam }) {
  const left = Math.min(1, (flag?.seconds ?? 0) / RING_SECONDS);
  return (
    <svg
      className={css.sign}
      viewBox="0 0 24 24"
      aria-hidden="true"
      data-team={FLAG_TEAMS[team]}
      data-state={flag?.state ?? "home"}
    >
      {flag?.state === "dropped" && (
        <circle cx="12" cy="12" r="14.5" pathLength={1} strokeDasharray={`${left} 1`} transform="rotate(-90 12 12)" />
      )}
      <g>
        <path d="M6 3h1.4v18H6z" />
        <path className={css.cloth} d="M8 4c4-2 6 2 11 0v9c-5 2-7-2-11 0z" />
      </g>
    </svg>
  );
}

type Props = { suit: Store<Suit>; players: PlayerSource | undefined };

export function FlagLine({ suit, players }: Props) {
  const flags = useStore(suit, (s) => s.flags);
  if (!flags) return null;
  const nameOf = nameFrom(players);
  const places = flags.flags.map((flag, i) => flagPlace(flag, i ? 1 : 0, nameOf));
  return (
    <div className={css.flagLine} role="img" aria-label={places.join(", ")}>
      {flags.flags.map((flag, i) => (
        <span key={FLAG_TEAMS[i]} style={{ "--place": flag.place / 100 } as CSSProperties}>
          <FlagSign flag={flag} team={i ? 1 : 0} />
        </span>
      ))}
    </div>
  );
}

export function FlagSays({ suit, players, me, team }: Props & { me: number | null; team: FlagTeam | null }) {
  const flags = useStore(suit, (s) => s.flags);
  const now = useNow(flags !== null);
  const said = flags && flagSays(flags, now, { me, team, nameOf: nameFrom(players) });
  if (!said) return null;
  return (
    <p className={css.roundSays} data-team={FLAG_TEAMS[said.team]} role="status">
      <b>{said.title}</b>
      {said.text}
    </p>
  );
}

/** What stays on a carrier's screen until they score, drop it or die. */
export function Carrying({ suit, me }: { suit: Store<Suit>; me: number | null }) {
  const team = useStore(suit, (s) => carriedBy(s.flags, me));
  if (team === null) return null;
  return (
    <>
      <div className={css.carryEdge} data-team={FLAG_TEAMS[team]} aria-hidden="true" />
      <p className={css.carryLine} data-team={FLAG_TEAMS[team]}>
        <FlagSign team={team} />
        <span>
          You have the {FLAG_TEAMS[team]} flag
          <small>
            <kbd>G</kbd> drops it
          </small>
        </span>
      </p>
    </>
  );
}
