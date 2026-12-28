"use client";

import { mapPicture } from "@nostalgia/protocol/maps";
import { MAP_TILE_MS } from "@/lib/game/match/rotation";
import type { MatchStore } from "@/lib/game/match/store";
import { useMatch } from "@/lib/game/match/useMatch";
import { useShowing } from "./useShowing";
import css from "./Overlay.module.scss";

/** The next map under the clock (design/last-round.html, A), then one line until the change. */
export function NextMap({ store, base }: { store: MatchStore; base?: string }) {
  const notice = useMatch(store, (s) => s.rotation);
  const expanded = useShowing(notice?.at ?? null, MAP_TILE_MS);
  if (!notice) return null;
  const picture = expanded && base !== undefined && mapPicture(notice.map, "thumb", base);
  return (
    <div className={css.nextMap} data-expanded={expanded} role="status">
      {picture && <span style={{ backgroundImage: `url("${picture.src}")` }} />}
      <div>
        <strong>{notice.lastRound ? "Last round" : "Changing soon"}</strong>
        {expanded ? "Next map" : "Next"} <b>{notice.map}</b>
      </div>
    </div>
  );
}
