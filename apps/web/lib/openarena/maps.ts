// OpenArena's maps: the pack each is in, and their names. Pure.
import type { MapPacks } from "../shared/mapPacks";

export { mapTitle } from "@nostalgia/protocol/openArenaMaps";

/** The names of the packs are apps/server/src/games/openarena/packs-pin.ts's. */
export const MAP_PACKS: MapPacks = {
  mapOf: ({ name }) => /^oa-3-map-(.+)\.pk3$/i.exec(name)?.[1]?.toLowerCase() ?? null,
};
