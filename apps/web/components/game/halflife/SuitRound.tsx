"use client";

// A round of Last Man Standing on the screen (design/half-life-last-man.html): a lamp for each player under the clock,
// which goes out as they fall, and what the middle says between rounds and when the radiation starts.
import { useEffect, useState } from "react";
import type { PlayerSource } from "@/lib/game/engine/players";
import { lampsOf, roundSays } from "@/lib/game/halflife/round";
import type { Suit } from "@/lib/game/halflife/state";
import type { MatchStore, Store } from "@/lib/game/match/store";
import { useStore } from "@/lib/game/match/useMatch";
import css from "./Suit.module.scss";

/** Over this many players the lamps are narrower, so that a full server's still fit. */
const MANY = 16;

/** The page's clock, read often enough for a second to change on time. It stands still while `on` is false. */
export function useNow(on: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const read = () => setNow(Date.now());
    read();
    const timer = setInterval(read, 200);
    return () => clearInterval(timer);
  }, [on]);
  return now;
}

export function RoundLamps({ suit, me }: { suit: Store<Suit>; me: number | null }) {
  const round = useStore(suit, (s) => s.round);
  if (!round || round.phase === "waiting") return null;
  const lamps = lampsOf(round);
  return (
    <div
      className={css.lamps}
      data-many={lamps.length > MANY || undefined}
      role="img"
      aria-label={`${lamps.filter((lamp) => lamp.alive).length} of ${lamps.length} players left`}
    >
      {lamps.map(({ player, alive }) => (
        <i key={player} data-me={player === me || undefined} data-out={!alive || undefined} />
      ))}
    </div>
  );
}

type Says = { store: MatchStore; suit: Store<Suit>; players: PlayerSource | undefined; me: number | null };

export function RoundSays({ store, suit, players, me }: Says) {
  const round = useStore(suit, (s) => s.round);
  const limit = useStore(suit, (s) => s.numbers.fragLimit);
  const now = useNow(round !== null);
  if (!round) return null;
  const said = roundSays(round, now, {
    me,
    limit,
    nameOf: (player) => players?.read().find((p) => p.index === player)?.name,
    winsOf: (player) => store.get().players[player]?.frags ?? 0,
  });
  if (!said) return null;
  return (
    <p className={css.roundSays} data-warn={said.warn || undefined} role="status">
      <b>{said.title}</b>
      {said.text}
    </p>
  );
}
