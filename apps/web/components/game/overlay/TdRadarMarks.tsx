"use client";

// Tower Defence's marks on the radar (lib/game/td/radarMarks): one canvas over the map's picture, under the player's own
// mark, drawn again each frame as the camera turns and the creatures walk. Nothing on servers of other modes.
import { useEffect, useRef } from "react";
import type { ViewSource } from "@/lib/game/engine/view";
import { RADAR_SIDE, type RadarRim } from "@/lib/game/match/radar";
import type { MatchStore } from "@/lib/game/match/store";
import { useMatch } from "@/lib/game/match/useMatch";
import { drawMarks, tdMarks } from "@/lib/game/td/radarMarks";
import css from "./Overlay.module.scss";

type Props = {
  store: MatchStore;
  view: ViewSource;
  /** The radar's side in pixels, and its rim, as it is drawn now. */
  measure: () => { side: number; rim: RadarRim };
};

export function TdRadarMarks({ store, view, measure }: Props) {
  const plays = useMatch(store, (s) => s.td !== null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const measured = useRef(measure);
  measured.current = measure;
  useEffect(() => {
    const el = canvas.current;
    const pen = el?.getContext("2d");
    if (!el || !pen) return;
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const { td } = store.get();
      const { side, rim } = measured.current();
      if (!td || !side) return;
      const dots = Math.min(2, window.devicePixelRatio || 1);
      const wide = Math.round(side * dots);
      if (el.width !== wide) el.width = el.height = wide;
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, wide, wide);
      pen.setTransform(dots, 0, 0, dots, wide / 2, wide / 2);
      drawMarks(pen, tdMarks(td, view.read(), side, rim, Date.now()), side / RADAR_SIDE);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [store, view, plays]);
  return plays ? <canvas ref={canvas} className={css.radarTd} /> : null;
}
