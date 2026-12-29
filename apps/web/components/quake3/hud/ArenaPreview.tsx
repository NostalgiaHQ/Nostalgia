"use client";

// The Free for All HUD over a plain picture, in one moment of a match at a time (lib/quake3/hud/preview). It is the real
// one, keys and all; what it asks the engine for goes nowhere, and the faces, which come from the game's packs, are
// left out.
import { useEffect, useMemo, useState } from "react";
import { Store } from "@/lib/shared/store";
import type { HudLink } from "@/lib/quake3/hud/link";
import { initialHud } from "@/lib/quake3/hud/match";
import { ARENA_MOMENTS, type ArenaMoment, previewArena } from "@/lib/quake3/hud/preview";
import css from "../../game/overlay/HudPreview.module.scss";
import { ArenaHud } from "./ArenaHud";

const nothing = () => {};

export function ArenaPreview({ initial }: { initial: ArenaMoment }) {
  const [moment, setMoment] = useState(initial);
  const [ready, setReady] = useState(false);
  const link = useMemo(
    (): HudLink => ({
      store: new Store(initialHud()),
      portraits: async () => null,
      say: nothing,
      board: nothing,
      show: nothing,
    }),
    [],
  );
  useEffect(() => {
    link.store.update(() => previewArena(moment, Date.now()));
    setReady(true);
    if (moment !== "scores") return;
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Tab" }));
    return () => void window.dispatchEvent(new KeyboardEvent("keyup", { code: "Tab" }));
  }, [link, moment, ready]);
  return (
    <main className={css.page}>
      <h1 className={css.title}>Quake III Arena HUD preview</h1>
      <div className={css.moments} role="group" aria-label="Moment">
        {(Object.keys(ARENA_MOMENTS) as ArenaMoment[]).map((key) => (
          <button
            key={key}
            type="button"
            className={`btn sm ${key === moment ? "primary" : ""}`}
            aria-pressed={key === moment}
            onClick={() => setMoment(key)}
          >
            {ARENA_MOMENTS[key]}
          </button>
        ))}
      </div>
      <div className={css.stage}>
        {ready && (
          <ArenaHud link={link} paused={false} weaponList corner={false} onTyping={nothing} onResume={nothing} />
        )}
      </div>
    </main>
  );
}
