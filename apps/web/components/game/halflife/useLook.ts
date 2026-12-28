"use client";

import { useEffect } from "react";
import type { SuitLink } from "@/lib/game/halflife/attach";

/** Often enough that the weapon strip follows the mouse wheel. */
const LOOK_MS = 60;

/** Keeps the client's own numbers read (the open weapon list, the time left, the camera): no message tells of them. */
export function useLook(link: Pick<SuitLink, "look">): void {
  useEffect(() => {
    const timer = setInterval(() => link.look(), LOOK_MS);
    return () => clearInterval(timer);
  }, [link]);
}
