import { existsSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { LOADING_FILES, loadingArt } from "./loadingArt";
import { progressPercent } from "./content/plan";

it("uses the mode's art in both bundled and hosted picture folders", () => {
  expect(loadingArt("war3", "maps/")).toMatchObject({
    image: "maps/winter-squad.webp",
    frame: "maps/war3-scoreboard.webp",
  });
  expect(loadingArt("zombie", "/maps")).toMatchObject({
    image: "/maps/outbreak-squad.webp",
    frame: "/maps/quarantine.webp",
  });
  expect(loadingArt("gungame", "maps/")).toMatchObject({ mode: "gungame", image: "maps/switchback.webp", frame: null });
  expect(loadingArt("csdm", "/maps/")).toMatchObject({ mode: "csdm", image: "/maps/dead-heat.webp", frame: null });
  expect(loadingArt("classic", "maps")).toMatchObject({
    mode: "classic",
    image: "maps/desert-squad.webp",
    frame: null,
  });
});

it("shows the game's own name and wallpaper when the server names no mode", () => {
  for (const mode of ["unknown", undefined] as const)
    expect(loadingArt(mode, "maps")).toMatchObject({
      mode: "classic",
      name: "Counter-Strike",
      image: "maps/desert-squad.webp",
    });
});

it("shows Half-Life's modes under Half-Life's name", () => {
  expect(loadingArt("hltdm", "maps")).toMatchObject({
    mode: "hltdm",
    tagline: "Half-Life",
    image: "maps/reactor.webp",
  });
  expect(loadingArt("hlinstagib", "maps")).toMatchObject({ name: "Instagib", image: "maps/one-beam.webp" });
  expect(loadingArt("hllms", "maps")).toMatchObject({ name: "Last Man Standing", image: "maps/last-one.webp" });
  expect(loadingArt("dodobj", "maps")).toMatchObject({ name: "Objectives", image: "maps/town-square.webp" });
  expect(loadingArt("hlctf", "maps")).toMatchObject({ name: "Capture the Flag", image: "maps/two-bases.webp" });
});

it("keeps the mode's words without a picture folder", () => {
  expect(loadingArt("war3", undefined)).toMatchObject({ name: "War3FT", image: null, frame: null });
});

it("ships every mode's wallpaper with the map pictures", () => {
  const folder = join(import.meta.dirname, "../../../site/public/maps");
  expect(LOADING_FILES).toContain("desert-squad.webp");
  for (const file of LOADING_FILES) expect(existsSync(join(folder, file)), file).toBe(true);
});

it("counts overlapping downloads, without rounding up to completion early", () => {
  expect(progressPercent({ engine: 0, files: 1, map: 0, connect: 0 })).toBe(50);
  expect(progressPercent({ engine: 1, files: 1, map: 1, connect: 0.99 })).toBe(99);
  expect(progressPercent({ engine: 1, files: 1, map: 1, connect: 1 })).toBe(100);
});
