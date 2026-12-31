"use client";

// Day of Defeat's radar for the settings window: the game's own, with its size and shape, over whatever is behind it,
// so what is picked there is what the match shows. It is laid out as on a picture of the size the HUD was designed at,
// whose top right corner shows.
import { useMemo } from "react";
import type { FrontLink } from "@/lib/game/dod/attach";
import { REACHES } from "@/lib/game/dod/radar";
import {
  FRONT_SAMPLE_MAP,
  FRONT_SAMPLE_NAMES,
  FRONT_SAMPLE_POINTS,
  FRONT_SAMPLE_VIEW,
} from "@/lib/game/dod/radarSample";
import { initialFront } from "@/lib/game/dod/state";
import { HUD_BASE } from "@/lib/game/hudSize";
import { Store } from "@/lib/game/match/store";
import type { RadarStyle } from "@/lib/game/setup/radarStyle";
import overlay from "../overlay/Overlay.module.scss";
import { useSheet } from "./FrontMap";
import { FrontRadar } from "./FrontRadar";
import css from "./Front.module.scss";

export function FrontRadarPreview({ look, pictures }: { look: RadarStyle; pictures: string | undefined }) {
  const link = useMemo(
    (): Pick<FrontLink, "map" | "front" | "names" | "overview"> => ({
      map: () => FRONT_SAMPLE_VIEW,
      front: new Store({ ...initialFront(), points: FRONT_SAMPLE_POINTS }),
      names: () => FRONT_SAMPLE_NAMES,
      overview: async () => undefined,
    }),
    [],
  );
  const sheet = useSheet(link, FRONT_SAMPLE_MAP, pictures);
  return (
    <div
      className={`${overlay.overlay} ${css.front}`}
      style={{ inset: "0 0 auto auto", inlineSize: HUD_BASE.width, blockSize: HUD_BASE.height }}
      aria-hidden="true"
    >
      <div className={css.right}>
        <FrontRadar link={link} sheet={sheet} look={look} reach={REACHES[0]} />
      </div>
    </div>
  );
}
