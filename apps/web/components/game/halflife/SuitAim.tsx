"use client";

// The crosshair in a Half-Life match (design/half-life-crosshair.html, option C), in place of the game's own.
import { useEffect } from "react";
import { crosshairOf } from "@/lib/game/halflife/crosshair";
import type { Suit } from "@/lib/game/halflife/state";
import type { Store } from "@/lib/game/match/store";
import { useStore } from "@/lib/game/match/useMatch";
import type { SuitCrosshair } from "@/lib/game/setup/suitCrosshair";
import { AimMark } from "./AimMark";
import css from "./Suit.module.scss";

/** Has the game stop drawing its own. Each join turns that back on first (setupCommands), for a client without our HUD. */
export function useOwnCrosshair(command: (text: string) => void): void {
  useEffect(() => command("crosshair 0"), [command]);
}

export function SuitAim({ suit, settings }: { suit: Store<Suit>; settings: SuitCrosshair }) {
  const now = useStore(suit, (s) => s);
  const drawing = crosshairOf(settings, now);
  return drawing && <AimMark className={css.crosshair} drawing={drawing} settings={settings} />;
}
