import type { ListedGameServer } from "@nostalgia/protocol";
import { describe, expect, it } from "vitest";
import { listFillings } from "./fill";
import { note, rows } from "./rows";
import { FAVOURITES_KEY, readFavourites, readLayout, saveFavourites, saveLayout } from "./saved";
import {
  countryChoices,
  FIRST_VIEW,
  modeChoices,
  ofGame,
  shown,
  SORT_KEYS,
  type SortKey,
  sortedBy,
  turned,
  type View,
} from "./view";

const server = (over: Partial<ListedGameServer>) =>
  ({
    game: "cs16",
    address: `203.0.113.7:${over.name}`,
    country: "DE",
    map: "de_dust2",
    players: 5,
    bots: 0,
    slots: 22,
    mode: "classic",
    fingerprints: ["ab"],
    ...over,
  }) as ListedGameServer;
const classic = server({ name: "Classic", players: 12 });
const bots = server({ name: "Bots", players: 20, bots: 20, country: null });
const flags = server({ name: "Flags", game: "quake3", mode: "q3ctf", map: "q3ctf1", country: "SE", players: 8 });
const lambda = server({ name: "Lambda", game: "hldm", mode: "hlctf", map: "crossfire", country: "US", players: 9 });
const all = [bots, flags, classic, lambda];
const none = new Set<string>();
const names = (view: Partial<View>, favourites: ReadonlySet<string> = none) =>
  shown(all, { ...FIRST_VIEW, ...view }, favourites).map(({ name }) => name);

describe("the order", () => {
  it("starts with the most people of every game, not counting bots", () => {
    expect(names({})).toEqual(["Classic", "Lambda", "Flags", "Bots"]);
  });
  it("can be any column's, both ways, with unknown countries last", () => {
    const both = (by: SortKey, favourites = none) => {
      const view = sortedBy({ ...FIRST_VIEW, by: by === "players" ? "name" : "players" }, by);
      return [view, sortedBy(view, by)].map((one) => names(one, favourites)[0]);
    };
    expect(both("players")).toEqual(["Classic", "Bots"]);
    expect(both("name")).toEqual(["Bots", "Lambda"]);
    expect(both("game")).toEqual(["Classic", "Lambda"]);
    expect(both("mode")).toEqual(["Lambda", "Classic"]);
    expect(both("map")).toEqual(["Lambda", "Flags"]);
    expect(both("country")).toEqual(["Classic", "Lambda"]);
    expect(both("favourite", new Set([flags.address]))).toEqual(["Flags", "Classic"]);
    for (const by of ["ascending", "descending"] as const)
      expect(names({ by: "country", dir: by }).at(-1)).toBe("Bots");
    expect(SORT_KEYS).toHaveLength(7);
    expect(turned(turned(FIRST_VIEW))).toEqual(FIRST_VIEW);
  });
});

describe("the filters", () => {
  it("find a mode in every game that has one of that name", () => {
    expect(names({ mode: "Capture the Flag" })).toEqual(["Lambda", "Flags"]);
    expect(names({ mode: "Capture the Flag", game: "quake3" })).toEqual(["Flags"]);
  });
  it("narrow by country, favourite and every word of the search", () => {
    expect(names({ country: "SE" })).toEqual(["Flags"]);
    expect(names({ favourites: true }, new Set([lambda.address]))).toEqual(["Lambda"]);
    expect(names({ query: "quake sweden" })).toEqual(["Flags"]);
    expect(names({ query: "dust2 sweden" })).toEqual([]);
  });
  it("offer only the modes and countries that have a server, and the chosen one", () => {
    const labels = (list: { label: string }[]) => list.map(({ label }) => label);
    expect(labels(modeChoices(all, FIRST_VIEW))).toEqual(["Capture the Flag", "Classic"]);
    expect(labels(modeChoices(all, { ...FIRST_VIEW, game: "cs16" }))).toEqual(["Classic"]);
    expect(labels(modeChoices([], { ...FIRST_VIEW, mode: "GunGame" }))).toEqual(["GunGame"]);
    expect(labels(countryChoices(all, FIRST_VIEW))).toEqual(["Germany", "Sweden", "United States"]);
    expect(labels(countryChoices([], { ...FIRST_VIEW, country: "FR" }))).toEqual(["France"]);
  });
  it("drop a mode that the next game doesn't have", () => {
    const view = { ...FIRST_VIEW, mode: "Capture the Flag" };
    expect(ofGame(view, "hldm").mode).toBe("Capture the Flag");
    expect(ofGame(view, "cs16").mode).toBe("");
    expect(ofGame(view, "").mode).toBe("Capture the Flag");
  });
});

describe("a row", () => {
  const row = (over: Partial<ListedGameServer>, favourites = none) =>
    String(rows([server({ name: "A", ...over })], favourites));
  it("joins on the main site's play page, which then leads back here", () => {
    expect(row({ address: "203.0.113.7:27015" })).toContain(
      'href="https://nostalgia-games-server.download/play/?server=203.0.113.7:27015&amp;from=frag16"',
    );
    expect(row({ game: "quake3", mode: "q3ffa" })).toContain("/play/quake3/?server=");
  });
  it("has no way into a full server, and the address of one without browser play", () => {
    expect(row({ players: 22 })).not.toContain("<a ");
    expect(row({ players: 22 })).toContain("Full");
    expect(row({ fingerprints: undefined, address: "203.0.113.7:27015" })).toContain('data-copy="203.0.113.7:27015"');
  });
  it("tells people from bots", () => {
    expect(row({ players: 5, bots: 1 })).toContain("<b>4</b> <small>of 22, 1 bot</small>");
  });
  it("says when it's a favourite and when it asks for a password", () => {
    expect(row({})).toContain('aria-pressed="false"');
    expect(row({ address: "a" }, new Set(["a"]))).toContain('aria-pressed="true"');
    expect(row({ locked: true })).toContain("Asks for a password");
  });
  it("can't bring HTML of its own", () => {
    expect(row({ name: "<img src=x onerror=alert(1)>" })).not.toContain("<img src=x");
  });
});

describe("the page as the Worker sends it", () => {
  function fill(servers: ListedGameServer[], selector: string, attributes: Record<string, string> = {}) {
    const at = new Map(Object.entries(attributes));
    let content = "";
    listFillings(servers)
      .find((one) => one.selector === selector)!
      .write({
        getAttribute: (name) => at.get(name) ?? null,
        setAttribute: (name, value) => at.set(name, value),
        removeAttribute: (name) => at.delete(name),
        setInnerContent: (text) => (content = text),
      });
    return { content, attributes: Object.fromEntries(at) };
  }
  it("has every game's servers, the fullest first, and counts them", () => {
    const { content } = fill(all, "[data-rows]");
    expect([...content.matchAll(/<strong>(\w+)/g)].map(([, name]) => name)).toEqual(names({}));
    expect(fill(all, "[data-list]").attributes["data-list"]).toBe("some");
    expect(fill(all, "[data-now]").content).toBe("<b>29</b> playing on <b>4</b> servers");
    expect(fill(all, "[data-count]", { "data-count": "" }).content).toBe("4");
    expect(fill(all, "[data-count]", { "data-count": "quake3" }).content).toBe("1");
  });
  it("says so when there are none", () => {
    expect(fill([], "[data-list]").attributes["data-list"]).toBe("none");
    expect(fill([], "[data-note]").content).toContain("No servers online right now");
  });
});

it("says why it shows nothing", () => {
  const say = (favourites: boolean, saved: ReadonlySet<string>) => String(note(all, [], { favourites }, saved));
  expect(say(false, none)).toContain("Nothing matches");
  expect(say(true, none)).toContain("No favourites saved");
  expect(say(true, new Set(["gone"]))).toContain("No favourite is online");
  expect(say(true, new Set([flags.address]))).toContain("Nothing matches");
  expect(String(note(all, all, FIRST_VIEW, none))).toBe("");
});

describe("what the browser keeps", () => {
  const memory = (items: Record<string, string> = {}) => ({
    getItem: (key: string) => items[key] ?? null,
    setItem: (key: string, value: string) => void (items[key] = value),
  });
  it("comes back as it was", () => {
    const store = memory();
    saveFavourites(store, new Set(["a", "b"]));
    saveLayout(store, "cards");
    expect([...readFavourites(store)]).toEqual(["a", "b"]);
    expect(readLayout(store)).toBe("cards");
  });
  it("is nothing where storage is missing, blocked or broken", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      },
    };
    for (const store of [
      undefined,
      blocked,
      memory({ [FAVOURITES_KEY]: "{" }),
      memory({ [FAVOURITES_KEY]: '{"a":1}' }),
    ]) {
      expect(readFavourites(store).size).toBe(0);
      expect(readLayout(store)).toBe("table");
      expect(() => saveFavourites(store, new Set(["a"]))).not.toThrow();
    }
  });
});
