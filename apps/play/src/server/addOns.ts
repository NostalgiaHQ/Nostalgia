// The folders a server's content host reads above Valve's game data (packages/content ContentSources pack), the first above
// the rest.
import type { PlayContext } from "../../../server/src/web/play.ts";

/** Nostalgia's skies, which are for Counter-Strike's maps, above its map pack. */
export const addOns = ({ mod, skies, pack }: Pick<PlayContext, "mod" | "skies" | "pack">): string[] =>
  [mod === "cstrike" ? skies : undefined, pack].filter((folder) => folder !== undefined);
