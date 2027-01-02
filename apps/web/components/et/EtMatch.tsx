"use client";

// The running match on the page: our HUD, and what is open over it (lib/et/layers.ts). The Esc menu is the page's own and
// stands over all of this, which hears no key meanwhile.
import { emoteModeOf } from "@nostalgia/theme/src/emotes/codes";
import { useEffect, useMemo, useState } from "react";
import type { Hud } from "@/lib/et/hud/link";
import { derived } from "@/lib/et/hud/source";
import { useSource } from "@/lib/et/hud/useSource";
import type { JoinStep, Picks } from "@/lib/et/hud/view";
import { coversHud, givingUpBy, mayShutJoin, showsWait } from "@/lib/et/layers";
import { beginJoin, lastJoined } from "@/lib/et/menus/joining";
import type { Session } from "@/lib/et/session";
import type { EtSetup } from "@/lib/et/setup";
import { EtHud } from "./hud/EtHud";
import { TeamMenu, VoiceMenu, VoteMenu } from "./menus/CallMenus";
import { EndMenu } from "./menus/EndMenu";
import { JoinMenu } from "./menus/JoinMenu";
import { ChartMenu, ScoresMenu } from "./menus/MatchMenus";
import { WaitMenu } from "./menus/WaitMenu";
import type { GameLayers } from "./useLayers";

const EMOTES = emoteModeOf("etobj");
const LISTS = { voice: VoiceMenu, fireteam: TeamMenu, vote: VoteMenu } as const;

interface Props {
  session: Session<Hud>;
  layers: GameLayers;
  setup: EtSetup;
  onSetup: (setup: EtSetup) => void;
  /** The Esc menu is open. */
  paused: boolean;
  /** The page's round buttons are in the corner of the picture. */
  corner: boolean;
  /** Frames in the last second, or null while the player has the FPS counter off. */
  fps: number | null;
  /** The wounded player holds the key that gives up. */
  givingUp: boolean;
  /** The chat box has the keyboard, or gives it back. */
  onTyping: (typing: boolean) => void;
  /** The chat box gives the mouse back. */
  onResume: () => void;
}

export function EtMatch(props: Props) {
  const { session, layers, setup, onSetup, paused, corner, fps, givingUp, onTyping, onResume } = props;
  const { hud } = session;
  const { now, facts } = layers;
  const { open } = now;
  const emotes = setup.emotes ? EMOTES : null;
  const list = open?.is === "list" ? open.list : null;
  const List = list && LISTS[list];
  const keep = (picks: Picks) => onSetup({ ...setup, joined: lastJoined(picks) });

  useEffect(() => hud.view(setup.fieldOfView), [hud, setup.fieldOfView]);
  useGiveUp(session, givingUp);

  return (
    <>
      <EtHud
        hud={hud}
        covered={paused || coversHud(now, facts)}
        emotes={emotes}
        corner={corner}
        fps={fps}
        givingUp={givingUp}
        onTyping={onTyping}
        onResume={onResume}
      />
      {open?.is === "chart" && <ChartMenu hud={hud} />}
      {open?.is === "scores" && <ScoresMenu hud={hud} />}
      {List && <List key={list} hud={hud} onClose={layers.shut} />}
      {!paused && showsWait(now, facts) && <WaitMenu hud={hud} onChosen={keep} onAll={() => layers.ask("join")} />}
      {open?.is === "join" && (
        <Joining
          hud={hud}
          step={open.step}
          last={setup.joined}
          watches={mayShutJoin(now, facts)}
          onDone={(picks) => {
            keep(picks);
            layers.joined(picks.side);
          }}
          onClose={layers.shut}
        />
      )}
      {facts.over && <EndMenu hud={hud} emotes={emotes} covered={paused} onTyping={onTyping} />}
    </>
  );
}

interface JoiningProps {
  hud: Hud;
  step: JoinStep | null;
  last: EtSetup["joined"];
  watches: boolean;
  onDone: (picks: Picks) => void;
  onClose: () => void;
}
/** The questions begin once, however the match goes on meanwhile. */
function Joining({ hud, step, last, ...menu }: JoiningProps) {
  const [start] = useState(() => ({ ...beginJoin(hud.match.get(), step, last), said: "" }));
  return <JoinMenu hud={hud} start={start} {...menu} />;
}

/** Gives up for a wounded player who says so with the jump key: at once, or once they held it where a life goes with it. */
function useGiveUp({ hud, giveUp }: Session<Hud>, asked: boolean): void {
  const way = useSource(useMemo(() => derived(hud.parts.down, (down) => down?.giveUp ?? null), [hud]));
  useEffect(() => (asked && way ? givingUpBy(way, giveUp) : undefined), [asked, way, giveUp]);
}
