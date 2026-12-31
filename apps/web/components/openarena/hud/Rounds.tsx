// Elimination's own words (design/openarena-hud.html): the count before a round, the last of a team, and how a round ended.
import { useState } from "react";
import { BACK_MS, roundNumber } from "@/lib/openarena/hud/match";
import { lastAlive } from "@/lib/openarena/hud/sides";
import { otherSide, SIDE_NAMES } from "@/lib/quake3/hud/servertext";
import { ownSide } from "@/lib/quake3/hud/team";
import { useFresh } from "../../quake3/hud/read";
import { Dial } from "./Dial";
import { type Part, useArena } from "./read";
import css from "./Rounds.module.scss";

export function RoundCount(part: Part) {
  const counts = useArena(part, (s) => s.round?.counts ?? null);
  const number = useArena(part, roundNumber);
  if (counts === null) return null;
  return (
    <div className={css.count} role="timer" aria-label={`Round ${number} starts in ${counts}`}>
      <Dial size={120} share={(counts * 1000) / BACK_MS} tone="hot">
        <b>{counts}</b>
      </Dial>
      <span>Round {number}. One life.</span>
    </div>
  );
}

export function RoundWords(part: Part) {
  const ended = useArena(part, (s) => s.round?.ended ?? null);
  const foes = useArena(part, lastAlive);
  const foe = useArena(part, (s) => otherSide(ownSide(s) ?? "red"));
  if (ended) {
    return (
      <div key={ended.id} className={css.words} role="status">
        <b data-side={ended.side ?? undefined}>
          {ended.side ? `${SIDE_NAMES[ended.side]} wins the round` : "Nobody wins the round"}
        </b>
        <span>{ended.how}</span>
      </div>
    );
  }
  return foes === null ? null : <Last foes={`${foes} ${foe}${foes === 1 ? "" : "s"} left`} />;
}

/** The words leave the middle of the picture again. The gauges keep saying it. */
const LAST_MS = 4000;
function Last({ foes }: { foes: string }) {
  const [since] = useState(() => Date.now());
  return (
    useFresh(since, LAST_MS) && (
      <div className={css.words} role="status">
        <b>Last one alive</b>
        <span>{foes}</span>
      </div>
    )
  );
}
