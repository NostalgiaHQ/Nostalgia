import { describe, expect, it } from "vitest";
import { EMOTE_MODES, NAMED } from "./codes.ts";
import { HEAD_ART } from "./heads.ts";
import { NAMED_ART } from "./named.ts";
import { symbolMask, symbolTile } from "./pattern.ts";

/** Each picture of a tile: where its middle is, and its paths. */
const placed = (tile: string) =>
  [...tile.matchAll(/<g transform="translate\((\d+) (\d+)\)[^>]*>(.*?)<\/g>/g)].map(([, x, y, paths]) => ({
    x: Number(x),
    y: Number(y),
    paths: paths!,
  }));

describe("the pattern of a mode's symbols", () => {
  it("is each mode's own, with its character and all its named pictures", () => {
    for (const mode of EMOTE_MODES) {
      const tile = symbolTile(mode);
      for (const drawing of [HEAD_ART[mode], ...NAMED[mode].map((name) => NAMED_ART[name])])
        for (const { d } of drawing) expect(tile, mode).toContain(`d="${d}"`);
    }
    expect(new Set(EMOTE_MODES.map((mode) => symbolTile(mode))).size).toBe(EMOTE_MODES.length);
  });

  it("has something from each game on a page without a mode", () => {
    const tile = symbolTile();
    for (const name of ["bomb", "rocket", "crowbar"] as const) expect(tile).toContain(`d="${NAMED_ART[name][0]!.d}"`);
  });

  it("goes on from one tile to the next: what the left edge cuts, the right one completes", () => {
    const pictures = placed(symbolTile("classic"));
    const left = pictures.filter(({ x }) => x === 0);
    expect(left.length).toBeGreaterThan(0);
    for (const { y, paths } of left) expect(pictures).toContainEqual({ x: 440, y, paths });
  });

  it("never has a picture beside itself", () => {
    for (const mode of EMOTE_MODES) {
      const pictures = placed(symbolTile(mode));
      for (const row of new Set(pictures.map(({ y }) => y))) {
        const across = pictures.filter(({ y }) => y === row).sort((a, b) => a.x - b.x);
        for (const [i, { paths }] of across.entries()) expect(paths, mode).not.toBe(across[i + 1]?.paths);
      }
    }
  });

  it("has only the mask's black and white, so the page picks the colour", () => {
    for (const mode of [undefined, ...EMOTE_MODES])
      expect([...new Set(symbolTile(mode).match(/#[0-9a-f]{3,6}\b/gi))].sort()).toEqual(["#000", "#fff"]);
  });

  it("is a url() that CSS reads to its end", () => {
    const mask = symbolMask("war3");
    expect(mask).toMatch(/^url\("data:image\/svg\+xml,[^"]+"\)$/);
    expect(decodeURIComponent(mask.slice('url("data:image/svg+xml,'.length, -2))).toBe(symbolTile("war3"));
  });
});
