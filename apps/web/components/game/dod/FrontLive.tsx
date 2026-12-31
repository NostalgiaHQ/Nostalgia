"use client";

import type { FrontLink } from "@/lib/game/dod/attach";
import { clockText } from "@/lib/game/dod/state";
import { useMatch, useStore } from "@/lib/game/match/useMatch";
import menu from "../GameMenu.module.scss";

/** The Esc menu's line about the match going on under it, for Day of Defeat. */
export function FrontLive({ link }: { link: Pick<FrontLink, "store" | "front"> }) {
  const teams = useMatch(link.store, (s) => s.teams);
  const health = useMatch(link.store, (s) => s.hud.health);
  const { secondsLeft, observing } = useStore(link.front, (f) => f.numbers);
  return (
    <p className={menu.live}>
      <i className={menu.dot} aria-hidden="true" />
      <span className={menu.say}>The match goes on</span>
      {secondsLeft !== null && <b>{clockText(secondsLeft)}</b>}
      <b>
        Allies {teams.T}, Axis {teams.CT}
      </b>
      {health > 0 && observing === 0 && <b>{health} HP</b>}
    </p>
  );
}
