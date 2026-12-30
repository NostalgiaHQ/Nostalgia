"use client";

// The HUD of each mode over a plain picture, in one moment of a match at a time (lib/quake3/hud/preview, duelPreview,
// teamPreview and flagPreview). It is the real one, keys and all; what it asks the engine for
// goes nowhere, and the faces, which come from the game's packs, are left out.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Store } from "@/lib/shared/store";
import type { HudLink } from "@/lib/quake3/hud/link";
import { initialHud } from "@/lib/quake3/hud/match";
import { DUEL_MOMENTS, isDuelMoment, previewDuel } from "@/lib/quake3/hud/duelPreview";
import type { HudState } from "@/lib/quake3/hud/match";
import { FLAG_MOMENTS, isFlagMoment, previewFlags } from "@/lib/quake3/hud/flagPreview";
import { withAdminPreview } from "@/lib/quake3/hud/adminPreview";
import { ARENA_MOMENTS, isArenaMoment, previewArena } from "@/lib/quake3/hud/preview";
import { isTeamMoment, previewTeam, TEAM_MOMENTS } from "@/lib/quake3/hud/teamPreview";
import { startSetup } from "@/lib/quake3/setup";
import css from "../../game/overlay/HudPreview.module.scss";
import { AdminMenu } from "../AdminMenu";
import { GameMenu } from "../GameMenu";
import { ArenaHud } from "./ArenaHud";

const nothing = () => {};
const SETUP = startSetup(() => 0);

export type PreviewMode = "arena" | "duel" | "team" | "flags";
type Preview = { names: Readonly<Record<string, string>>; make: (moment: string, now: number) => HudState };
const PREVIEWS: Readonly<Record<PreviewMode, Preview>> = {
  arena: { names: ARENA_MOMENTS, make: (moment, now) => previewArena(isArenaMoment(moment) ? moment : "play", now) },
  duel: { names: DUEL_MOMENTS, make: (moment, now) => previewDuel(isDuelMoment(moment) ? moment : "play", now) },
  team: { names: TEAM_MOMENTS, make: (moment, now) => previewTeam(isTeamMoment(moment) ? moment : "play", now) },
  flags: { names: FLAG_MOMENTS, make: (moment, now) => previewFlags(isFlagMoment(moment) ? moment : "play", now) },
};

export function ArenaPreview({ mode, initial }: { mode: PreviewMode; initial: string }) {
  const { names, make } = PREVIEWS[mode];
  const [moment, setMoment] = useState(initial in names ? initial : "play");
  const [ready, setReady] = useState(false);
  const [ask, setAsk] = useState(0);
  const chatting = useRef(false);
  const onTyping = useCallback((typing: boolean) => void (chatting.current = typing), []);
  const menu = moment === "sides";
  const link = useMemo(
    (): HudLink => ({
      store: new Store(initialHud()),
      portraits: async () => null,
      say: nothing,
      command: nothing,
      board: nothing,
      show: nothing,
    }),
    [],
  );
  useEffect(() => {
    link.store.update(() => withAdminPreview(make(moment, Date.now())));
    setReady(true);
    if (moment !== "scores") return;
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Tab" }));
    return () => void window.dispatchEvent(new KeyboardEvent("keyup", { code: "Tab" }));
  }, [link, make, moment, ready]);
  return (
    <main className={css.page}>
      <h1 className={css.title}>Quake III Arena HUD preview</h1>
      <div className={css.moments} role="group" aria-label="Moment">
        {Object.entries(names).map(([key, name]) => (
          <button
            key={key}
            type="button"
            className={`btn sm ${key === moment ? "primary" : ""}`}
            aria-pressed={key === moment}
            onClick={() => setMoment(key)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className={css.stage}>
        {ready && (
          <>
            <AdminMenu link={link} paused={menu} ask={ask} typing={chatting} onOpen={nothing} onResume={nothing} />
            <ArenaHud
              link={link}
              paused={false}
              weaponList
              emoticons
              corner={false}
              onTyping={onTyping}
              onResume={nothing}
            />
          </>
        )}
      </div>
      {ready && menu && (
        <GameMenu
          server="Rocket Lunch Break"
          map="q3dm7"
          fps={125}
          ping={24}
          setup={SETUP}
          box={{ width: 1280, height: 720, ratio: 1 }}
          invite=""
          link={link}
          onChange={nothing}
          onAdmin={() => {
            setMoment("play");
            setAsk((n) => n + 1);
          }}
          onResume={() => setMoment("play")}
          onLeave={nothing}
        />
      )}
    </main>
  );
}
