import { describe, expect, it } from "vitest";
import { placesOf } from "./suits";

describe("the teams' suits", () => {
  it("puts Half-Life's own suit in place of both teams' models, however the host's files spell it", () => {
    expect(placesOf("valve/models/player/helmet/Helmet.mdl")).toEqual([
      "valve/models/player/helmet/Helmet.mdl",
      "valve/models/player/blue/blue.mdl",
      "valve/models/player/red/red.mdl",
    ]);
  });

  it("leaves every other file where it is", () => {
    for (const path of ["valve/models/player/gordon/gordon.mdl", "valve/models/player/helmet/helmet.bmp"])
      expect(placesOf(path)).toEqual([path]);
  });
});
