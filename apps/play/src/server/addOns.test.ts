import { expect, it } from "vitest";
import { addOns } from "./addOns";

it("puts Counter-Strike's skies above its map pack, and gives Half-Life none", () => {
  expect(addOns({ mod: "cstrike", skies: "/skies", pack: "/pack" })).toEqual(["/skies", "/pack"]);
  expect(addOns({ mod: "cstrike", pack: "/pack" })).toEqual(["/pack"]);
  expect(addOns({ mod: "valve", skies: "/skies" })).toEqual([]);
});
