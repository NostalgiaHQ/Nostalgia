// The map's pictures: the loading screen's (@nostalgia/protocol/maps), which ones this page has shown already, and the
// radar's view from above (@nostalgia/protocol/radar).
import { type MapPicture, mapPicture } from "@nostalgia/protocol/maps";
import { type RadarPicture, radarPicture } from "@nostalgia/protocol/radar";

/** The map's full-screen picture under `pictures` (the folder the page serves them from), or none. */
export function backdropOf(map: string, pictures: string | undefined): MapPicture | undefined {
  return pictures === undefined ? undefined : mapPicture(map, "backdrop", pictures);
}

/** The map seen from above for the radar, under `pictures` (the same folder as the backdrops), or none. */
export function radarOf(map: string, pictures: string | undefined): RadarPicture | undefined {
  return pictures === undefined ? undefined : radarPicture(map, pictures);
}

const shown = new Set<string>();

/** Show a previously loaded map picture immediately when it appears again, without repeating the fade. */
export const wasShown = (src: string): boolean => shown.has(src);

export function markShown(src: string): void {
  shown.add(src);
}
