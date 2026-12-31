"use client";

// The Esc menu over the game: every game's (../shared/EscMenu.tsx), with the side and the class, the scores, a vote, the
// keys and the licence.
import { useEffect, useMemo, useState } from "react";
import { CLASSES, SIDE_NAMES } from "@/lib/et/hud/classes";
import { firstPicks } from "@/lib/et/hud/joinRules";
import type { Hud } from "@/lib/et/hud/link";
import { type Match, ownSide } from "@/lib/et/hud/match";
import { steady } from "@/lib/et/hud/parts";
import { derived } from "@/lib/et/hud/source";
import { useSource } from "@/lib/et/hud/useSource";
import { voteState } from "@/lib/et/hud/votes";
import { CheckIcon, KeyboardIcon, ListIcon, PageIcon, UserIcon } from "../Icons";
import { AdminRow } from "../shared/AdminRow";
import { EscMenu, type EscMenuProps } from "../shared/EscMenu";
import type { Reading } from "../shared/useGameScreen";
import { SetupRows, type SetupRowsProps } from "./SetupRows";

export type GameMenuProps = SetupRowsProps &
  EscMenuProps & {
    hud: Hud;
    /** The match is over: nobody joins, and the scores are on the screen. */
    over: boolean;
    /** Opens one of the game's own menus in place of this one. */
    onAsk: (what: "join" | "scores" | "vote") => void;
    onAdmin: () => void;
    /** Opens a window of text over this one. */
    onRead: (what: Reading) => void;
  };

/** What the menu says of the player: "Axis, Medic". */
const roleOf = (state: Match): string => {
  const side = ownSide(state);
  return side ? `${SIDE_NAMES[side]}, ${CLASSES[firstPicks(state).cls].name}` : "You watch";
};

export function GameMenu({ setup, box, onChange, hud, over, onAsk, onAdmin, onRead, ...menu }: GameMenuProps) {
  const still = useMemo(() => steady(hud.match), [hud]);
  const role = useSource(useMemo(() => derived(still, roleOf), [still]));
  const votes = useSource(useMemo(() => derived(still, voteState), [still]));
  const admin = useSource(useMemo(() => derived(still, (state) => state.admin.role), [still]));
  useReturn();
  return (
    <EscMenu
      {...menu}
      status={over ? "The match is over" : "The match goes on"}
      where={`${menu.map} · ${menu.ping} ms · ${menu.fps} fps`}
      settings={{
        rows: <SetupRows setup={setup} box={box} onChange={onChange} />,
        about: "Picture, mouse, sound",
      }}
      first={
        <>
          {!over && (
            <>
              <button type="button" onClick={() => onAsk("join")}>
                <UserIcon />
                Side, class and weapon
                <small>{role}</small>
              </button>
              <button type="button" onClick={() => onAsk("scores")}>
                <ListIcon />
                Scores
                <kbd>Tab</kbd>
              </button>
            </>
          )}
          {votes && (
            <button type="button" disabled={votes === "on"} onClick={() => onAsk("vote")}>
              <CheckIcon />
              Call a vote
              <small>{votes === "on" ? "One is on now" : "Map, sides, a new start"}</small>
            </button>
          )}
          <AdminRow role={admin} onOpen={onAdmin} />
          <button type="button" onClick={() => onRead("keys")}>
            <KeyboardIcon />
            Keys
            <small>What each one does</small>
          </button>
        </>
      }
      last={
        <button type="button" onClick={() => onRead("licence")}>
          <PageIcon />
          Licence of the game
        </button>
      }
    />
  );
}

/** The focus goes back to where it was in the menu under this one: the questions of joining, or the end of a match. */
function useReturn(): void {
  // Before the menu itself takes it.
  const [before] = useState(() => document.activeElement);
  useEffect(
    () => () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    },
    [before],
  );
}
