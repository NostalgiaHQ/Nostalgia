import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ART_NAMES, artOf, MODE_TILES } from "./games";
import { MODES } from "./servers";

const PAGES = join(import.meta.dirname, "..", "content", "games");
const ART = join(import.meta.dirname, "..", "..", "..", "server", "src", "assets", "art");

describe("the games' tiles", () => {
  it("lead to pages that exist, at headings those pages have", () => {
    for (const { href } of MODE_TILES) {
      const [, slug, heading] = /^\/games\/([a-z0-9-]+)\/(?:#([a-z0-9-]+))?$/.exec(href) ?? [];
      const file = join(PAGES, `${slug}.md`);
      expect(existsSync(file), href).toBe(true);
      if (!heading) continue;
      const headings = [...readFileSync(file, "utf8").matchAll(/^#{2,3} (.+)$/gm)].map((match) =>
        match[1]!.toLowerCase().replaceAll(" ", "-"),
      );
      expect(headings, href).toContain(heading);
    }
  });

  it("leave no page without a tile", () => {
    const linked = new Set(MODE_TILES.map(({ href }) => href.split("/")[2]));
    for (const file of readdirSync(PAGES)) expect(linked, file).toContain(file.replace(/\.md$/, ""));
  });

  it("use pictures the server app has", () => {
    for (const art of ART_NAMES) expect(existsSync(join(ART, `${art}.webp`)), art).toBe(true);
  });

  it("give every mode on the list a picture of its own game", () => {
    for (const mode of Object.keys(MODES) as (keyof typeof MODES)[]) {
      const game = mode.startsWith("q3") ? "quake3" : mode.startsWith("hl") ? "hldm" : "cs16";
      const art = artOf({ game, mode } as Parameters<typeof artOf>[0]);
      expect(MODE_TILES.find((tile) => tile.art === art)?.game, mode).toBe(game);
    }
  });
});
