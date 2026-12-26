import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { markBody } from "./festive/marks.ts";
import { BALL, MARK_COLORS, SHAFT, SHINE, STRIPES } from "./mark.ts";

const file = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), "utf8");

// The SVG files can't import mark.ts, so a change to the mark that misses one fails here.
describe("the files that hold the mark", () => {
  for (const path of ["apps/server/src/assets/mark.svg", "apps/site/public/favicon.svg", "apps/client/build/icon.svg"])
    it(`${path} draws it as mark.ts has it`, () => {
      const svg = file(path);
      for (const { d, color } of STRIPES) expect(svg).toContain(`<path stroke="${color}" d="${d}"/>`);
      expect(svg).toContain(`<path stroke="${MARK_COLORS.teal}" stroke-width="${SHAFT.width}" d="${SHAFT.d}"/>`);
      for (const [{ cx, cy, r }, fill] of [
        [BALL, MARK_COLORS.teal],
        [SHINE, MARK_COLORS.cream],
      ] as const)
        expect(svg).toContain(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`);
    });

  it("is the plain mark the festive code puts back", () => {
    for (const { d, color } of STRIPES)
      expect(markBody(null)).toContain(`<path d="${d}" fill="none" stroke="${color}"`);
  });
});
