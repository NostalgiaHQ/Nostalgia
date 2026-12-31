"use client";

// For what changes with every picture of the game: `draw` writes it to an element or a canvas by ref, and React has no
// part in it. It runs after each render, and once each time a source has changed, still before the browser paints the
// picture the engine has just made. Nothing runs while nothing changes.
import { useEffect, useLayoutEffect, useRef } from "react";
import type { Source } from "@/lib/et/hud/source";

export function useLive(draw: () => void, live: Source<unknown>, more?: Source<unknown>): void {
  const now = useRef(draw);
  useLayoutEffect(() => {
    now.current = draw;
    draw();
  });
  useEffect(() => {
    let waits = false;
    let gone = false;
    // The engine tells several things for one picture: they are drawn together.
    const changed = () => {
      if (waits) return;
      waits = true;
      queueMicrotask(() => {
        waits = false;
        if (!gone) now.current();
      });
    };
    const stops = [live, more].map((source) => source?.subscribe(changed));
    return () => {
      gone = true;
      for (const stop of stops) stop?.();
    };
  }, [live, more]);
}
