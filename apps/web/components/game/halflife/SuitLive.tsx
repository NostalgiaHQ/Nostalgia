"use client";

import type { SuitLink } from "@/lib/game/halflife/attach";
import { board, clockText, ordinal, scoreWord, standing } from "@/lib/game/halflife/standing";
import { useMatch, useStore } from "@/lib/game/match/useMatch";
import menu from "../GameMenu.module.scss";

/** The Esc menu's line about the match going on under it, for Half-Life. */
export function SuitLive({ link }: { link: Pick<SuitLink, "store" | "suit" | "players"> }) {
  const state = useMatch(link.store, (s) => s);
  const suit = useStore(link.suit, (s) => s);
  const mine = standing(board(link.players?.read() ?? [], state, suit));
  const { secondsLeft } = suit.numbers;
  return (
    <p className={menu.live}>
      <i className={menu.dot} aria-hidden="true" />
      <span className={menu.say}>The match goes on</span>
      {secondsLeft !== null && <b>{clockText(secondsLeft)}</b>}
      {mine && (
        <b>
          {ordinal(mine.place)}, {mine.frags} {scoreWord(suit, mine.frags)}
        </b>
      )}
      {state.hud.health > 0 && suit.numbers.observing === 0 && <b>{state.hud.health} HP</b>}
    </p>
  );
}
