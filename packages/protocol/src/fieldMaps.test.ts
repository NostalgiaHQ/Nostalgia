import { existsSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { FIELD_PLACEMENTS, fieldFile, fieldMap } from "./fieldMaps.ts";

test("a map's field map is found under the pictures folder, whatever its name's case", () => {
  const place = { x: 1, y: 2, zoom: 1.5, rotated: true };
  expect(fieldMap("dod_Test", "/maps/", { dod_test: place })).toEqual({
    src: "/maps/dod_test.field.jpg",
    placement: place,
  });
  expect(fieldMap("dod_other", "/maps", { dod_test: place })).toBeUndefined();
  expect(fieldMap("constructor", "/maps", {})).toBeUndefined();
});

test("every one of the game's 22 maps has a field map, and each its file and a place on its map", () => {
  const pictures = join(import.meta.dirname, "../../../apps/site/public/maps");
  const entries = Object.entries(FIELD_PLACEMENTS);
  expect(entries).toHaveLength(22);
  expect(entries.map(([map]) => map)).toEqual(entries.map(([map]) => map).sort());
  for (const [map, { x, y, zoom }] of entries) {
    expect(existsSync(join(pictures, fieldFile(map))), map).toBe(true);
    expect(
      [x, y].every((n) => Number.isInteger(n) && Math.abs(n) < 4096),
      map,
    ).toBe(true);
    expect(zoom, map).toBeGreaterThan(0.5);
  }
});
