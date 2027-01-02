import { describe, expect, it } from "vitest";
import { GAME_SITES, isFromList, LIST_SITE, siteAt, siteFrom } from "./gameSites";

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

it("knows the players of the page with every game's servers, which is no one game's site", () => {
  expect(siteAt("frag16.com")).toBe(LIST_SITE);
  expect(isFromList("?server=203.0.113.7:27015&from=frag16")).toBe(true);
  expect(siteFrom("?from=frag16")).toBeUndefined();
  for (const search of ["", "?from=quake", "?from=FRAG16"]) expect(isFromList(search), search).toBe(false);
});
