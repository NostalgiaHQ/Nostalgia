// How the HUD's parts read an OpenArena match: each draws again only when what it reads changes.
import { useMemo, useState } from "react";
import type { ArenaState } from "@/lib/openarena/hud/match";
import { type Benches, benchesOf } from "@/lib/openarena/hud/sides";
import type { HudLink } from "@/lib/quake3/hud/link";
import { DOWN_MS } from "@/lib/quake3/hud/team";
import { useStore } from "@/lib/shared/useStore";
import { useWake } from "../../game/overlay/useWake";

export type ArenaLink = HudLink<ArenaState>;
export type Part = { link: ArenaLink };
export const useArena = <T>({ link }: Part, select: (state: ArenaState) => T): T => useStore(link.store, select);

/** Both teams. They are made anew from every snapshot, so they are compared by what they say. */
export function useBenches(part: Part): Benches {
  const newest = useArena(part, (s) => s.kills.at(-1)?.at);
  const [now, setNow] = useState(() => Date.now());
  // One who was fragged gets their colours back a moment later.
  useWake(newest !== undefined && now < newest + DOWN_MS ? newest + DOWN_MS : null, setNow);
  const said = useArena(part, (s) => JSON.stringify(benchesOf(s, Date.now())));
  return useMemo(() => JSON.parse(said) as Benches, [said]);
}
