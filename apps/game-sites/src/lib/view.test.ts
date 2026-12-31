import type { ListedGameServer } from "@nostalgia/protocol";
import { GAME_SITES } from "@nostalgia/protocol/gameSites";
import { describe, expect, it } from "vitest";
import { FIRST_VIEW, quickest, selected, serversOf, shown, sortedBy } from "./view";

const server = (over: Partial<ListedGameServer> = {}) =>
  ({
    game: "cs16",
    id: "abcdefghij",
    address: "203.0.113.7:27015",
    country: "DE",
    name: "Friday",
    map: "de_dust2",
    players: 5,
    bots: 1,
    slots: 22,
    mode: "classic",
    version: "2.9.0",
    since: 0,
    checkedAt: 0,
    servicePort: 27016,
    fingerprints: ["ab"],
    ...over,
  }) as ListedGameServer;
const names = (list: ListedGameServer[]) => list.map(({ name }) => name);

it("shows only the site's game, and only servers a browser can join", () => {
  const all = [
    server(),
    server({ name: "Arena", game: "quake3", mode: "q3ffa" }),
    server({ name: "Old", fingerprints: [] }),
  ];
  expect(names(serversOf(GAME_SITES.cstrike, all))).toEqual(["Friday"]);
  expect(names(serversOf(GAME_SITES.quake, all))).toEqual(["Arena"]);
});

describe("the list", () => {
  const list = [
    server({ name: "Bots", players: 10, bots: 10, country: null }),
    server({ name: "Full", players: 22, bots: 0, map: "de_aztec", country: "US" }),
    server({ name: "Some", players: 4, bots: 0, mode: "zombie", map: "zm_dust2", country: "NL" }),
  ];
  it("starts with the most people, not counting bots", () => {
    expect(names(shown(list, FIRST_VIEW))).toEqual(["Full", "Some", "Bots"]);
  });
  it("leaves out full servers and ones with only bots when asked", () => {
    expect(names(shown(list, { ...FIRST_VIEW, free: true, busy: true }))).toEqual(["Some"]);
  });
  it("searches names, maps, modes and countries, by every word", () => {
    expect(names(shown(list, { ...FIRST_VIEW, query: "dust2 netherlands" }))).toEqual(["Some"]);
    expect(names(shown(list, { ...FIRST_VIEW, query: "zombie" }))).toEqual(["Some"]);
    expect(shown(list, { ...FIRST_VIEW, query: "dust2 france" })).toEqual([]);
  });
  it("shows one map's servers when asked", () => {
    expect(names(shown(list, { ...FIRST_VIEW, map: "zm_dust2" }))).toEqual(["Some"]);
    expect(shown(list, { ...FIRST_VIEW, map: "oasis" })).toEqual([]);
  });
  it("sorts every column both ways, with unknown countries last", () => {
    const byCountry = sortedBy(FIRST_VIEW, "country");
    expect(names(shown(list, byCountry))).toEqual(["Some", "Full", "Bots"]);
    expect(names(shown(list, sortedBy(byCountry, "country")))).toEqual(["Full", "Some", "Bots"]);
    const byName = sortedBy(FIRST_VIEW, "name");
    expect(names(shown(list, byName))).toEqual(["Bots", "Full", "Some"]);
    expect(names(shown(list, sortedBy(byName, "name")))).toEqual(["Some", "Full", "Bots"]);
  });
  it("sends Quick play to the fullest server with a free place", () => {
    expect(quickest(list)?.name).toBe("Some");
    expect(quickest([list[1]!])).toBeUndefined();
  });
  it("keeps the chosen server while it's shown, and picks one with a place otherwise", () => {
    const shownNow = shown(list, FIRST_VIEW);
    expect(selected(shownNow)?.name).toBe("Some");
    expect(selected([])).toBeUndefined();
  });
});
