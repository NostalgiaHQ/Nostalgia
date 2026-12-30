"use client";

// The radar for the settings window (design/radar-size-shape.html, 4A): the game's own, with its size and shape, over
// whatever is behind it, so what is picked there is what the match shows. It is laid out as on a picture of the size the
// HUD was designed at, whose top left corner shows.
import { useMemo, useRef } from "react";
import type { FrameCounter } from "@/lib/game/engine/frames";
import type { ViewSource } from "@/lib/game/engine/view";
import { HUD_BASE } from "@/lib/game/hudSize";
import { radarSample, SAMPLE_MAP, SAMPLE_ME, SAMPLE_VIEW } from "@/lib/game/match/radarSample";
import { MatchStore } from "@/lib/game/match/store";
import type { RadarStyle } from "@/lib/game/setup/radarStyle";
import { radarOf } from "../mapArt";
import { FpsTag } from "./FpsCounter";
import css from "./Overlay.module.scss";
import { Radar } from "./Radar";
import { useRadarScale } from "./useRadarScale";

const view: ViewSource = { read: () => SAMPLE_VIEW };
const frames: FrameCounter = { drew: () => {}, tick: () => {}, fps: () => 144 };

type Props = {
  look: RadarStyle;
  /** Where the page serves map pictures from; without it the radar shows its survey grid. */
  pictures: string | undefined;
  /** The FPS counter is on. */
  fps: boolean;
};

export function RadarPreview({ look, pictures, fps }: Props) {
  const overlay = useRef<HTMLDivElement>(null);
  useRadarScale(overlay, look.size);
  const store = useMemo(() => {
    const store = new MatchStore();
    store.update(() => radarSample());
    return store;
  }, []);
  return (
    <div
      ref={overlay}
      className={css.overlay}
      style={{ inset: "0 auto auto 0", inlineSize: HUD_BASE.width, blockSize: HUD_BASE.height }}
      aria-hidden="true"
    >
      <div className={css.topLeft}>
        <Radar
          store={store}
          me={SAMPLE_ME}
          view={view}
          picture={radarOf(SAMPLE_MAP, pictures)}
          map={SAMPLE_MAP}
          look={look}
        />
        {fps && <FpsTag frames={frames} />}
      </div>
    </div>
  );
}
