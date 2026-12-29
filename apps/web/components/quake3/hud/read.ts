// How the HUD's parts read the match: each draws again only when what it reads changes.
import { useMemo, useState } from "react";
import { type Duel, duelOf } from "@/lib/quake3/hud/duel";
import type { HudLink } from "@/lib/quake3/hud/link";
import type { HudState } from "@/lib/quake3/hud/match";
import { type Teams, teamsOf } from "@/lib/quake3/hud/team";
import { useStore } from "@/lib/shared/useStore";
import { useWake } from "../../game/overlay/useWake";

export type Part = { link: HudLink };
export const useHud = <T>({ link }: Part, select: (state: HudState) => T): T => useStore(link.store, select);

/** Who faces whom. It is made anew from every snapshot, so it is compared by what it says. */
export function useDuel(part: Part): Duel {
  const said = useHud(part, (s) => JSON.stringify(duelOf(s)));
  return useMemo(() => JSON.parse(said) as Duel, [said]);
}

/** Both teams, compared by what they say, as above. */
export function useTeams(part: Part): Teams {
  const said = useHud(part, (s) => JSON.stringify(teamsOf(s)));
  return useMemo(() => JSON.parse(said) as Teams, [said]);
}

/** Whether something that came at `at` still shows, `ms` long. */
export function useFresh(at: number | undefined, ms: number): boolean {
  const [now, setNow] = useState(() => Date.now());
  const fresh = at !== undefined && now - at < ms;
  useWake(fresh ? at + ms : null, setNow);
  return fresh;
}

export const clockText = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
