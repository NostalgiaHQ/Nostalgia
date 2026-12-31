// Day of Defeat's field maps: each map from above as an army map on paper, which its radar turns under the marks and M
// shows whole, and where each lies on its map. They are our own drawings, made from the map files (tools/map-pictures,
// npm run map-field), kept beside the map pictures in apps/site/public/maps; the play page copies them into its own
// folder. Imported as `@nostalgia/protocol/fieldMaps`, apart from the package's index, so pages don't bundle Zod.
import { FIELD_PLACEMENTS } from "./fieldPlacements";

export { FIELD_PLACEMENTS };

/**
 * Where a field map lies, as the game tells where its own pictures do: the point at its middle, and how much closer it
 * is than one 8192 units wide. Every one is four by three. North (y) is up on a rotated one; on the others x is, and y
 * is to the left.
 */
export type FieldPlacement = { x: number; y: number; zoom: number; rotated: boolean };
export type FieldManifest = Readonly<Record<string, FieldPlacement>>;
export type FieldMap = { src: string; placement: FieldPlacement };

/** A map's file, named relative to the app's pictures folder. */
export const fieldFile = (map: string): string => `${map}.field.jpg`;

/** A map's field map under `base` (the folder the app serves the pictures from), if it has one. */
export function fieldMap(
  map: string,
  base: string,
  placements: FieldManifest = FIELD_PLACEMENTS,
): FieldMap | undefined {
  const key = map.toLowerCase();
  const placement = Object.hasOwn(placements, key) ? placements[key] : undefined;
  return placement && { src: `${base.replace(/\/+$/, "")}/${fieldFile(key)}`, placement };
}
