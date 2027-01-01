import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { ListedGameServer } from "@nostalgia/protocol";
import { MAP_PICTURES } from "@nostalgia/protocol/maps";
import { describe, expect, it } from "vitest";
import { DRAWN, mapPicture } from "./maps";
import { rows } from "./rows";

const APP = join(import.meta.dirname, "../../..");

describe("the maps' pictures", () => {
  it("are the files there are", () => {
    for (const [game, maps] of Object.entries(DRAWN))
      expect(
        readdirSync(join(APP, "src/assets/maps", game))
          .map((file) => file.replace(".webp", ""))
          .sort(),
      ).toEqual([...maps].sort());
    for (const { backdrop } of Object.values(MAP_PICTURES))
      expect(existsSync(join(APP, "../site/public/maps", backdrop)), backdrop).toBe(true);
  });

  it("are found by the game and the map's name in any case", () => {
    expect(mapPicture("cs16", "de_dust2", "")).toBe("/maps/cs16/de_dust2.webp");
    expect(mapPicture("quake3", "Q3DM17", ".small")).toBe("/maps/quake3/q3dm17.small.webp");
    expect(mapPicture("et", "oasis", "")).toBe("/maps/et/oasis.webp");
    expect(mapPicture("cs16", "crossfire", "")).toBeNull();
  });
});

describe("a server's map", () => {
  const html = (over: Partial<ListedGameServer>) =>
    String(
      rows(
        [
          { game: "dod", mode: "dodobj", name: "A", address: "203.0.113.7:1", slots: 8, players: 0, bots: 0, ...over },
        ] as ListedGameServer[],
        new Set(),
      ),
    );

  it("is shown beside its name and on the card", () => {
    const row = html({ map: "dod_anzio" });
    expect(row).toContain('src="/maps/dod/dod_anzio.small.webp" alt=""');
    expect(row).toContain("--pic:url(/maps/dod/dod_anzio.webp)");
    expect(row).toContain("<span>dod_anzio</span>");
  });

  it("without a picture shows a folded map, and the mode's picture on the card", () => {
    const row = html({ map: "dod_homemade" });
    expect(row).not.toContain("/maps/");
    expect(row).toContain('<span class="shot"');
    expect(row).toMatch(/--pic:url\(\/art\/[a-z0-9]+\.card\.webp\)/);
  });
});
