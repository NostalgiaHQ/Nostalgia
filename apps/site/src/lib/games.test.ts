import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ART_NAMES, artOf, gameHref, labelsOf, MODE_TILES } from "./games";
import { GAME_ORDER, GAMES, gameOfMode, MODES } from "./servers";

const PAGES = join(import.meta.dirname, "..", "content", "games");
const ART = join(import.meta.dirname, "..", "..", "..", "server", "src", "assets", "art");

describe("the games' tiles", () => {
  it("lead to a game's one page, or to its part of the Games page", () => {
    expect(gameHref("quake3")).toBe("/games/quake-3/");
    expect(gameHref("et")).toBe("/games/enemy-territory/");
    expect(gameHref("openarena")).toBe("/games/openarena/");
    expect(gameHref("cs16")).toBe("/games/#counter-strike");
  });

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

  it("stand game by game: every mode on the list, in six games and twenty-four modes as the home page says", () => {
    expect(GAME_ORDER).toHaveLength(6);
    expect(MODE_TILES.map(({ mode }) => mode)).toEqual(Object.keys(MODES).filter((mode) => mode !== "unknown"));
    expect(MODE_TILES).toHaveLength(24);
    for (const game of GAME_ORDER) {
      const names = MODE_TILES.filter((tile) => tile.game === game).map(({ name }) => name);
      expect(new Set(names).size, game).toBe(names.length);
    }
  });

  it("go by the game's name on its own site, or by its full name while it has none", () => {
    expect(labelsOf("quake3")).toMatchObject({ name: "Quake III Arena", short: "Quake" });
    expect(labelsOf("et").name).toBe("Enemy Territory");
    expect(labelsOf("openarena")).toMatchObject({ name: "OpenArena", short: "OpenArena" });
  });

  it("leave the game's name to the heading over them", () => {
    for (const { text, href } of MODE_TILES)
      for (const { name } of Object.values(GAMES)) expect(text, href).not.toContain(name.split(" ")[0]);
  });

  it("use pictures the server app has", () => {
    for (const art of ART_NAMES) expect(existsSync(join(ART, `${art}.webp`)), art).toBe(true);
  });

  it("give every mode on the list a picture of its own game", () => {
    for (const mode of Object.keys(MODES) as (keyof typeof MODES)[]) {
      const game = gameOfMode(mode) ?? "cs16";
      const art = artOf({ game, mode } as Parameters<typeof artOf>[0]);
      expect(MODE_TILES.find((tile) => tile.art === art)?.game, mode).toBe(game);
    }
  });
});
