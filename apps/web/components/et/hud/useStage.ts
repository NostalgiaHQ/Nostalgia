"use client";

// Follows the size of the game's picture and says how large the HUD draws on it.
import { type RefObject, useLayoutEffect, useState } from "react";
import { DRAWN_FOR, hudScale } from "@/lib/et/hud/size";
import type { PictureSize } from "@/lib/et/hud/world";

export interface Stage extends PictureSize {
  /** What the HUD's own pixels are multiplied with (`--k` in the styles). */
  scale: number;
}

export function useStage(root: RefObject<HTMLElement | null>): Stage {
  const [stage, setStage] = useState<Stage>({ ...DRAWN_FOR, scale: 1 });
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => {
      const size = { width: el.clientWidth, height: el.clientHeight };
      if (!size.width || !size.height) return; // hidden: it keeps what it was
      setStage((was) =>
        was.width === size.width && was.height === size.height ? was : { ...size, scale: hudScale(size) },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [root]);
  return stage;
}
