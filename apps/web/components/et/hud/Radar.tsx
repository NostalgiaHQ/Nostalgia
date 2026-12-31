"use client";

// The round map at the top left: the player in its middle, their heading up. It is one canvas that is painted when the
// engine has told something new, so it costs no layout (radarPainter.ts).
import { useEffect, useMemo, useRef, useState } from "react";
import type { Hud } from "@/lib/et/hud/link";
import { radarFrame } from "@/lib/et/hud/radar";
import { derived } from "@/lib/et/hud/source";
import { useSource } from "@/lib/et/hud/useSource";
import css from "./Corners.module.scss";
import { inksOf } from "./inks";
import { type PaintRadar, RADAR_SIDE, radarPainter } from "./radarPainter";
import { useLive } from "./useLive";

/** The pictures of the map's floors, once the browser has read them. */
function usePictures(addresses: readonly (string | null)[]): readonly (HTMLImageElement | null)[] {
  const [pictures, setPictures] = useState<readonly (HTMLImageElement | null)[]>([]);
  useEffect(() => {
    let gone = false;
    setPictures([]);
    addresses.forEach((address, floor) => {
      if (!address) return;
      const picture = new Image();
      picture.src = address;
      picture.decode().then(
        () => gone || setPictures((before) => addresses.map((_, i) => (i === floor ? picture : (before[i] ?? null)))),
        () => {},
      );
    });
    return () => {
      gone = true;
    };
  }, [addresses]);
  return pictures;
}

export function Radar({ hud, scale }: { hud: Hud; scale: number }) {
  const { live, radar, floors, own } = hud.parts;
  const canvas = useRef<HTMLCanvasElement>(null);
  const painter = useRef<{ paint: PaintRadar; ratio: number } | null>(null);
  const pictures = usePictures(useSource(floors));
  const shown = useSource(useMemo(() => derived(radar, (view) => view !== null), [radar]));

  useLive(
    () => {
      const el = canvas.current;
      const view = radar.get();
      if (!el || !view) return;
      const ratio = scale * window.devicePixelRatio;
      if (painter.current?.ratio !== ratio) {
        el.width = el.height = Math.round(RADAR_SIDE * ratio);
        const pen = el.getContext("2d");
        painter.current = pen && { paint: radarPainter(pen, inksOf(el), ratio), ratio };
      }
      painter.current?.paint(
        radarFrame(view, live.get()),
        pictures[view.picture?.floor ?? 0] ?? null,
        own.get()?.side ?? "allies",
      );
    },
    live,
    radar,
  );
  return <canvas ref={canvas} className={css.radar} role="img" aria-label="The map around you" hidden={!shown} />;
}
