// The crosshairs a player profile keeps, one for each kind of game, as the settings show them. Which one a game has is
// in lib/game/gameClients.
import type { Dispatch, ReactNode, SetStateAction } from "react";
import type { GameClient } from "@/lib/game/gameClients";
import type { PlaySetup } from "@/lib/game/setup/setup";
import { suitCrosshairSummary } from "@/lib/game/setup/suitCrosshair";
import { CrosshairPicker, CrosshairPreview, crosshairSummary } from "./CrosshairPicker";
import { SuitCrosshairPicker, SuitCrosshairPreview } from "./SuitCrosshairPicker";

type CrosshairSetting = {
  /** The game it is for, over its settings where another game's are beside it. */
  title: string;
  summary: (setup: PlaySetup) => string;
  preview: (setup: PlaySetup) => ReactNode;
  picker: (setup: PlaySetup, setSetup: Dispatch<SetStateAction<PlaySetup>>) => ReactNode;
};

/** In the order the settings outside a game list them. */
export const CROSSHAIRS: Readonly<Record<NonNullable<GameClient["crosshair"]>, CrosshairSetting>> = {
  crosshair: {
    title: "Counter-Strike 1.6",
    summary: (setup) => crosshairSummary(setup.crosshair),
    preview: (setup) => <CrosshairPreview crosshair={setup.crosshair} />,
    picker: (setup, setSetup) => (
      <CrosshairPicker crosshair={setup.crosshair} onChange={(crosshair) => setSetup((s) => ({ ...s, crosshair }))} />
    ),
  },
  suitCrosshair: {
    title: "Half-Life",
    summary: (setup) => suitCrosshairSummary(setup.suitCrosshair),
    preview: (setup) => <SuitCrosshairPreview crosshair={setup.suitCrosshair} one />,
    picker: (setup, setSetup) => (
      <SuitCrosshairPicker
        crosshair={setup.suitCrosshair}
        onChange={(suitCrosshair) => setSetup((s) => ({ ...s, suitCrosshair }))}
      />
    ),
  },
};
