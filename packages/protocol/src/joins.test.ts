import { describe, expect, it } from "vitest";
import { MODS, siteMods } from "./gameMods";
import { isDirect, isListed, JOINS } from "./joins";
import { LISTED_GAMES } from "./registry";

describe("how each game is joined", () => {
  it("is said for every game on the list", () => {
    expect(Object.keys(JOINS)).toEqual([...LISTED_GAMES]);
    for (const { page } of Object.values(JOINS)) expect(page).toMatch(/^(?:[a-z0-9-]+\/)?$/);
  });

  it("tells a game on the list from one that only a host's own page has", () => {
    for (const game of LISTED_GAMES) expect(isListed(game)).toBe(true);
    for (const game of ["openarena", "doom", "", "toString"]) expect(isListed(game)).toBe(false);
  });

  it("is over UDP, from the page they share, for the games Xash3D runs, and direct for the rest", () => {
    const shared = LISTED_GAMES.filter((game) => JOINS[game].page === "");
    expect(shared.toSorted()).toEqual(siteMods.map((mod) => MODS[mod].game).toSorted());
    expect(LISTED_GAMES.filter((game) => !isDirect(game))).toEqual(shared);
  });

  it("gives each other game a page of its own", () => {
    const pages = LISTED_GAMES.map((game) => JOINS[game].page).filter((page) => page !== "");
    expect(pages).toEqual(["quake3/", "et/"]);
    expect(new Set(pages).size).toBe(pages.length);
  });
});
