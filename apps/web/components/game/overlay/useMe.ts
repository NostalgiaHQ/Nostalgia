"use client";

import { useEffect, useState } from "react";
import type { MatchLink } from "@/lib/game/match/attach";

/** Our player index, from the game's player list; it doesn't change while connected. */
export function useMe(link: Pick<MatchLink, "players">): number | null {
  const [me, setMe] = useState<number | null>(null);
  useEffect(() => {
    if (me !== null || !link.players) return;
    const look = () => {
      const index = link.players?.read().find((p) => p.me)?.index;
      if (index) setMe(index);
    };
    look();
    const retry = setInterval(look, 1000);
    return () => clearInterval(retry);
  }, [link, me]);
  return me;
}
