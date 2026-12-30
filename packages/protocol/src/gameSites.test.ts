import { describe, expect, it } from "vitest";
import { GAME_SITES, siteAt, siteFrom } from "./gameSites";

describe("the site a player came from", () => {
  it("is one of ours, by its id", () => {
    expect(siteFrom("?server=203.0.113.7:27015&from=quake")).toBe(GAME_SITES.quake);
  });
  it("is none for anything else, so a link can't choose where the page leads back to", () => {
    for (const search of ["", "?from=", "?from=https://example.com", "?from=toString", "?from=__proto__"])
      expect(siteFrom(search)).toBeUndefined();
  });
});

it("finds a site by its exact host", () => {
  expect(siteAt("browser-halflife.win")).toBe(GAME_SITES.halflife);
  expect(siteAt("browser-halflife.win.example.com")).toBeUndefined();
});
