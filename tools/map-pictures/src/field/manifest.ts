// The source of packages/protocol/src/fieldPlacements.ts: where every field map lies, one map a line, in name order.
import type { FieldManifest } from "@nostalgia/protocol/fieldMaps";

export function fieldManifestSource(placements: FieldManifest): string {
  const lines = Object.keys(placements)
    .sort()
    .map((map) => {
      const { x, y, zoom, rotated } = placements[map]!;
      return `  ${map}: { x: ${x}, y: ${y}, zoom: ${zoom}, rotated: ${rotated} },`;
    });
  return [
    "// Written by tools/map-pictures (npm run map-field): where each field map lies. Don't edit it by hand.",
    'import type { FieldManifest } from "./fieldMaps";',
    "",
    `export const FIELD_PLACEMENTS: FieldManifest = {\n${lines.join("\n")}\n};`,
    "",
  ].join("\n");
}
