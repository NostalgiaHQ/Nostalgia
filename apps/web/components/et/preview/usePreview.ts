"use client";

// A moment of a match for the page /dev/et, by its address: the HUD's link as the real one's, and the menu that is open.
import { useEffect, useMemo } from "react";
import type { PreviewAddress } from "@/lib/et/hud/preview/address";
import { type PreviewHud, previewHud } from "@/lib/et/hud/preview/hud";
import { type MenuOpen, moved, sceneOf } from "@/lib/et/hud/preview/moments";

export interface Preview {
  hud: PreviewHud;
  /** Null: the HUD alone. */
  open: MenuOpen | null;
}

/** `sent` hears the orders a server would get; keep it by useCallback. */
export function usePreview(address: PreviewAddress, sent?: (orders: readonly string[]) => void): Preview {
  const { match, open } = useMemo(() => sceneOf(address), [address]);
  const hud = useMemo(() => previewHud(match, sent), [match, sent]);
  const { moves } = address;
  useEffect(() => {
    if (!moves) return;
    let frame = 0;
    let began: number | null = null;
    const step = (now: number) => {
      began ??= now;
      hud.match.update(() => moved(match, (now - began!) / 1000));
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [hud, match, moves]);
  return { hud, open };
}
