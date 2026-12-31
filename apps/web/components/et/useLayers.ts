"use client";

// The layers over a running game: keeps what is open (lib/et/layers.ts), and hears the keys that open and shut it. The
// menus themselves hear a key before this, so the page takes it as its game screen begins, before any menu is there.
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Hud } from "@/lib/et/hud/link";
import { steady } from "@/lib/et/hud/parts";
import { derived, type Source } from "@/lib/et/hud/source";
import { useSource } from "@/lib/et/hud/useSource";
import type { Picks } from "@/lib/et/hud/view";
import {
  asked,
  closed,
  type Facts,
  factsOf,
  hasKeys,
  interrupted,
  joinedAs,
  type Layers,
  NO_LAYERS,
  NOWHERE,
  pressed,
  released,
  settled,
  upKey,
} from "@/lib/et/layers";
import type { Session } from "@/lib/et/session";
import { useMenuKeys } from "./menus/useMenuKeys";

export interface GameLayers {
  now: Layers;
  facts: Facts;
  /** The page has the keys and the mouse. */
  busy: boolean;
  /** What the Esc menu opens. */
  ask: (what: "join" | "scores" | "vote") => void;
  /** The questions of joining, from the small list of who waits. */
  shut: () => void;
  /** The server took what the player chose. */
  joined: (side: Picks["side"]) => void;
  /** The Esc menu opened. */
  interrupt: () => void;
}

const nothing = () => () => {};
const NO_FACTS: Source<Facts> = { get: () => NOWHERE, subscribe: nothing };

/** `game`: null before the player has pressed Play. */
export function useLayers(game: Session<Hud> | null): GameLayers {
  const plays = () => game?.snapshot().step === "playing";
  const playing = useSyncExternalStore(game?.subscribe ?? nothing, plays, plays);
  const told = useSource(useMemo(() => (game ? derived(steady(game.hud.match), factsOf) : NO_FACTS), [game]));
  const facts = playing ? told : NOWHERE;
  const [layers, setLayers] = useState(NO_LAYERS);
  // What the match shuts and opens counts at once: nothing of it draws for one picture more.
  const now = settled(layers, facts);
  useEffect(() => setLayers(now), [now]);

  useMenuKeys((key, { repeat }) => {
    const next = pressed(now, key, repeat, facts);
    if (next) setLayers(next);
    return next !== null;
  });
  useEffect(() => {
    const up = (event: KeyboardEvent) => setLayers((before) => released(before, upKey(event)));
    const blur = () => setLayers((before) => released(before, null));
    window.addEventListener("keyup", up, { capture: true });
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keyup", up, { capture: true });
      window.removeEventListener("blur", blur);
    };
  }, []);

  return {
    now,
    facts,
    busy: hasKeys(now, facts),
    ask: useCallback((what) => setLayers((before) => asked(before, what)), []),
    shut: useCallback(() => setLayers(closed), []),
    joined: useCallback((side) => setLayers((before) => joinedAs(before, side)), []),
    interrupt: useCallback(() => setLayers(interrupted), []),
  };
}
