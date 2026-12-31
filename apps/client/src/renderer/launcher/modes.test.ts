import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GAME_DOCK, HOME_PICTURE, modeName, modeThumb, rowThumb, scenePictures } from "./modes";

const art = (src: string) => join(import.meta.dirname, "../../../../server/src/assets", src.replace("/small", ""));

describe("the modes' pictures", () => {
  it("are there for every mode, each its own", () => {
    const modes = GAME_DOCK.flatMap((game) => game.modes);
    expect(modes).toHaveLength(18);
    const thumbs = modes.map(modeThumb).filter((src) => src !== null);
    expect(new Set(thumbs).size).toBe(modes.length);
    for (const src of [...thumbs, HOME_PICTURE]) expect(existsSync(art(src)), src).toBe(true);
  });

  it("fill the window with the map where there's a picture of it, else with the mode", () => {
    expect(scenePictures({ game: "cs16", mode: "classic", map: "de_dust2" })).toEqual([
      "maps/de_dust2.backdrop.jpg",
      "art/classic.webp",
    ]);
    expect(scenePictures({ game: "quake3", mode: "q3duel", map: "q3dm6" })).toEqual(["art/q3duel.webp"]);
    expect(scenePictures({ game: "quake3", mode: "unknown", map: "" })).toEqual(["art/q3ffa.webp"]);
    expect(modeThumb("hltdm")).toBe("art/small/hltdm.webp");
    expect(scenePictures({ game: "hldm", mode: "hltdm", map: "crossfire" })).toEqual(["art/hltdm.webp"]);
    expect(scenePictures({ game: "dod", mode: "dodrealism", map: "dod_caen" })).toEqual(["art/dodrealism.webp"]);
    expect(rowThumb({ game: "cs16", mode: "unknown" })).toBe("art/small/classic.webp");
  });
});

it("a mode is called what the site calls it", () => {
  expect([modeName("csdm"), modeName("q3ctf"), modeName("hlffa"), modeName("unknown")]).toEqual([
    "Deathmatch",
    "Capture the Flag",
    "Deathmatch",
    "Other mode",
  ]);
});
