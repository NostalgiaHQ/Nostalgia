"use client";

// Sizes the radar for the player's choice (design/radar-size-shape.html): sets --radar-scale on the overlay, which the
// radar and everything placed by it read ($radar-side in _kit.scss). On the overlay rather than the radar, since the
// next map's notice and the menus beside the radar follow it too.
import { type RefObject, useLayoutEffect } from "react";
import { type RadarSize, radarSizeScale } from "@/lib/game/setup/radarStyle";

export function useRadarScale(overlay: RefObject<HTMLElement | null>, size: RadarSize): void {
  useLayoutEffect(() => {
    overlay.current?.style.setProperty("--radar-scale", String(radarSizeScale(size)));
  }, [overlay, size]);
}
