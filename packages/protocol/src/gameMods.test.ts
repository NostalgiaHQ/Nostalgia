import { describe, expect, it } from "vitest";
import { GamePath } from "./content";
import { gameMods, inGameFolder, modeIn, modOf, modOfGame, MODS, siteMods, webMods } from "./gameMods";
import { GAME_MODES, HLDM_MODES } from "./modes";
import { LISTED_GAMES, ReportedMode } from "./registry";

describe("the games by their folder", () => {
  it("has each its own files first, and modes no other has", () => {
    const seen = new Set<string>();
    for (const mod of gameMods) {
      const { folders, modes } = MODS[mod];
      expect(folders[0]).toBe(mod);
      expect(folders.at(-1)).toBe("valve");
      for (const mode of modes) {
        expect(seen.has(mode)).toBe(false);
        seen.add(mode);
      }
    }
  });

  it("finds the folder of each game a browser can play, by the site's game and by its modes", () => {
    for (const mod of webMods) for (const mode of MODS[mod].modes) expect(modOf(mode)).toBe(mod);
    for (const mod of siteMods) {
      const { game } = MODS[mod];
      expect(LISTED_GAMES).toContain(game);
      expect(modOfGame(game)).toBe(mod);
    }
  });

  it("takes a mode it doesn't know, or none, for Counter-Strike's", () => {
    for (const mode of [undefined, "unknown", "q3ffa"]) expect(modOf(mode)).toBe("cstrike");
  });

  it("keeps a server's mode in its own game", () => {
    expect(modeIn("hldm", "hllms")).toBe("hllms");
    expect(modeIn("hldm", undefined)).toBe(HLDM_MODES[0]);
    expect(modeIn("hldm", "unknown")).toBe(HLDM_MODES[0]);
    expect(modeIn("cs16", undefined)).toBeUndefined();
    expect(modeIn("cs16", "unknown")).toBe("unknown");
    expect(modeIn("cs16", GAME_MODES[1])).toBe("zombie");
  });

  it("has a play page know every mode a browser can play", () => {
    for (const mod of webMods) for (const mode of MODS[mod].modes) expect(ReportedMode.parse(mode)).toBe(mode);
    expect(ReportedMode.parse("q3ffa")).toBe("unknown");
  });

  it("lets browsers write under every game's folder and nowhere else", () => {
    for (const mod of gameMods) {
      expect(GamePath.safeParse(`${mod}/maps/a_map-2.bsp`).success).toBe(true);
      expect(GamePath.safeParse(`${mod}/../secret`).success).toBe(false);
      expect(GamePath.safeParse(`${mod}/.hidden`).success).toBe(false);
      expect(inGameFolder(`${mod.toUpperCase()}/maps/x.bsp`)).toBe(true);
    }
    for (const path of ["quake/maps/x.bsp", "maps/x.bsp", "cstrikes/x", "xcstrike/x"]) {
      expect(GamePath.safeParse(path).success).toBe(false);
      expect(inGameFolder(path)).toBe(false);
    }
  });
});
