import {
  ALL_GAMES_QUERY,
  GAME_MODES,
  HLDM_MODES,
  OPENARENA_MODES,
  type ListedGameServer,
  DOD_MODES,
  ET_MODES,
  LISTED_GAMES,
  QUAKE3_MODES,
  REGISTRY_PATH,
} from "@nostalgia/protocol";
import { describe, expect, it } from "vitest";
import {
  ago,
  blocks,
  count,
  fill,
  GAME_ORDER,
  gameOfMode,
  isFull,
  modeChoices,
  MODES,
  modeText,
  people,
  playersText,
  readView,
  toggleSort,
  totals,
  viewQuery,
  visible,
} from "./servers";
import { LIST_PATH } from "./site";

type Cs16Server = Extract<ListedGameServer, { game: "cs16" }>;
type Quake3Server = Extract<ListedGameServer, { game: "quake3" }>;

function server(fields: Partial<Cs16Server>): Cs16Server {
  return {
    id: "abcdefghjk",
    address: "203.0.113.7:27015",
    country: "LT",
    name: "Nostalgia Classic",
    map: "de_dust2",
    players: 0,
    bots: 0,
    slots: 16,
    game: "cs16",
    mode: "classic",
    version: "0.1.0",
    since: 0,
    checkedAt: 0,
    ...fields,
  };
}

const arena = (fields: Partial<Quake3Server>): Quake3Server => ({
  ...server({}),
  address: "203.0.113.7:27960",
  name: "Arena",
  map: "q3dm17",
  slots: 8,
  game: "quake3",
  mode: "q3ffa",
  edition: "demo",
  ...fields,
});

const none = { query: "", hideEmpty: false, hideFull: false, mode: "all" } as const;

describe("the server list", () => {
  const busy = server({ id: "busy000000", name: "Busy", players: 12, bots: 2 });
  const bots = server({ id: "bots000000", name: "Bots only", players: 14, bots: 14 });
  const full = server({ id: "full000000", name: "Full house", players: 16, slots: 16, map: "cs_office" });
  const zombie = server({ id: "zomb000000", name: "Night", players: 3, mode: "zombie", map: "zm_ice_attack" });

  it("puts the servers with the most people first, however many bots they have", () => {
    expect(visible([bots, zombie, busy, full], none).map((s) => s.id)).toEqual([
      "full000000",
      "busy000000",
      "zomb000000",
      "bots000000",
    ]);
  });

  it("counts bots apart from people", () => {
    expect(people(busy)).toBe(10);
    expect(people(bots)).toBe(0);
    expect(playersText(busy)).toBe("10 + 2 bots / 16");
    expect(playersText(server({ players: 2, bots: 1 }))).toBe("1 + 1 bot / 16");
    expect(playersText(full)).toBe("16 / 16");
  });

  it("hides empty servers, where only bots play, and full ones", () => {
    expect(visible([bots, busy, full], { ...none, hideEmpty: true }).map((s) => s.name)).toEqual([
      "Full house",
      "Busy",
    ]);
    expect(visible([bots, busy, full], { ...none, hideFull: true }).map((s) => s.name)).toEqual(["Busy", "Bots only"]);
    expect(isFull(full)).toBe(true);
  });

  it("finds servers by every word of the search, in the name, map, mode or address", () => {
    expect(visible([busy, full, zombie], { ...none, query: "office" }).map((s) => s.name)).toEqual(["Full house"]);
    expect(visible([busy, full, zombie], { ...none, query: "  ZOMBIE   ice " }).map((s) => s.name)).toEqual(["Night"]);
    expect(visible([busy, full, zombie], { ...none, query: "203.0.113" })).toHaveLength(3);
    expect(visible([busy, full, zombie], { ...none, query: "dust2 night" })).toEqual([]);
  });

  it("names a mode the list doesn't know as another mode", () => {
    const other = server({ id: "othr000000", name: "Something new", mode: "unknown" });
    expect(visible([busy, other], { ...none, query: "other mode" }).map((s) => s.name)).toEqual(["Something new"]);
  });

  it("shows one mode, and counts each mode's servers for the drop-down", () => {
    const war3 = server({ id: "war3000000", name: "Legends", players: 5, mode: "war3", map: "de_inferno" });
    const all = [busy, bots, zombie, war3];
    expect(visible(all, { ...none, mode: "zombie" }).map((s) => s.name)).toEqual(["Night"]);
    expect(visible(all, { ...none, mode: "classic", hideEmpty: true }).map((s) => s.name)).toEqual(["Busy"]);
    expect(modeChoices(all, { ...none, mode: "zombie" })).toEqual([
      { mode: "all", count: 4 },
      { mode: "classic", count: 2 },
      { mode: "zombie", count: 1 },
      { mode: "war3", count: 1 },
      { mode: "csdm", count: 0 },
      { mode: "gungame", count: 0 },
      { mode: "td", count: 0 },
      { mode: "q3ffa", count: 0 },
      { mode: "q3tdm", count: 0 },
      { mode: "q3duel", count: 0 },
      { mode: "q3ctf", count: 0 },
      { mode: "hlffa", count: 0 },
      { mode: "hltdm", count: 0 },
      { mode: "hlinstagib", count: 0 },
      { mode: "hllms", count: 0 },
      { mode: "hlctf", count: 0 },
      { mode: "dodobj", count: 0 },
      { mode: "dodtdm", count: 0 },
      { mode: "dodsnipers", count: 0 },
      { mode: "dodrealism", count: 0 },
      { mode: "etobj", count: 0 },
      { mode: "oaffa", count: 0 },
      { mode: "oaduel", count: 0 },
      { mode: "oatdm", count: 0 },
      { mode: "oactf", count: 0 },
      { mode: "oaelim", count: 0 },
    ]);
    expect(modeChoices(all, { ...none, query: "night" }).map((c) => c.count)).toEqual([
      1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ]);
  });

  it("offers Other mode only while a server has one, or it's chosen", () => {
    const other = server({ id: "othr000000", mode: "unknown" });
    expect(modeChoices([busy], none).map((c) => c.mode)).not.toContain("unknown");
    expect(modeChoices([busy, other], none).at(-1)).toEqual({ mode: "unknown", count: 1 });
    expect(modeChoices([busy], { ...none, mode: "unknown" }).at(-1)).toEqual({ mode: "unknown", count: 0 });
  });

  it("sorts by each column both ways, and keeps most people first among equals", () => {
    const war3 = server({ id: "war3000000", name: "Legends", players: 5, mode: "war3", map: "de_inferno" });
    const all = [busy, bots, zombie, war3, full];
    const names = (key: "players" | "name" | "mode" | "map", dir: "asc" | "desc") =>
      visible(all, none, { key, dir }).map((s) => s.name);
    expect(names("name", "asc")).toEqual(["Bots only", "Busy", "Full house", "Legends", "Night"]);
    expect(names("name", "desc")).toEqual(["Night", "Legends", "Full house", "Busy", "Bots only"]);
    expect(names("mode", "asc")).toEqual(["Full house", "Busy", "Bots only", "Night", "Legends"]);
    expect(names("map", "asc")).toEqual(["Full house", "Busy", "Bots only", "Legends", "Night"]);
    expect(names("players", "asc")).toEqual(["Bots only", "Night", "Legends", "Busy", "Full house"]);
    expect(visible(all, none).map((s) => s.name)).toEqual(names("players", "desc"));
  });

  it("flips a column's direction on a second click, and starts each column its own way", () => {
    expect(toggleSort({ key: "players", dir: "desc" }, "players")).toEqual({ key: "players", dir: "asc" });
    expect(toggleSort({ key: "players", dir: "desc" }, "name")).toEqual({ key: "name", dir: "asc" });
    expect(toggleSort({ key: "name", dir: "asc" }, "players")).toEqual({ key: "players", dir: "desc" });
  });

  it("keeps the mode and the sort in the address, leaving the defaults out", () => {
    const view = { mode: "zombie", sort: { key: "map", dir: "desc" } } as const;
    expect(viewQuery(view)).toBe("?mode=zombie&sort=map&dir=desc");
    expect(readView(viewQuery(view))).toEqual(view);
    expect(viewQuery(readView(""))).toBe("");
    expect(readView("?sort=name")).toEqual({ mode: "all", sort: { key: "name", dir: "asc" } });
    expect(readView("?mode=surf&sort=ping&dir=up")).toEqual(readView(""));
    expect(readView("?mode=unknown").mode).toBe("unknown");
    expect(readView("?sort=toString").sort.key).toBe("players");
  });

  it("fills the capacity bar from 0 to 100", () => {
    expect(fill(server({ players: 4, slots: 16 }))).toBe(25);
    expect(fill(server({ players: 20, slots: 16 }))).toBe(100);
    expect(fill(server({ players: 1, slots: 0 }))).toBe(0);
  });

  it("totals servers and people for the status bar", () => {
    expect(totals([busy, bots, zombie])).toEqual({ servers: 3, people: 13 });
    expect(count(1, "server")).toBe("1 server");
    expect(count(0, "player")).toBe("0 players");
    expect(count(2, "person", "people")).toBe("2 people");
  });

  it("says how long ago the list was made", () => {
    expect(ago(1000, 5000)).toBe("just now");
    expect(ago(0, 40_000)).toBe("40 s ago");
    expect(ago(0, 3 * 60_000 + 5000)).toBe("3 min ago");
    expect(ago(0, 2 * 3_600_000)).toBe("2 h ago");
    expect(ago(5000, 1000)).toBe("just now");
  });
});

describe("a block for each game", () => {
  const dust = server({ id: "dust000000", name: "Dust", players: 9 });
  const zombie = server({ id: "zomb000000", name: "Night", players: 3, mode: "zombie", map: "zm_ice_attack" });
  const yard = arena({ id: "yard000000", name: "The Yard", players: 5, bots: 1 });
  const duel = arena({ id: "duel000000", name: "Duels", players: 6, mode: "q3duel", map: "q3tourney2" });
  const all = [zombie, yard, dust, duel];
  const names = (filters: Partial<typeof none> | { mode: "q3duel" | "zombie" | "unknown" } | { query: string }) =>
    blocks(all, { ...none, ...filters }).map((block) => [block.game, ...block.servers.map((s) => s.name)]);

  it("keeps each game's servers together, with everyone online counted whatever the filters hide", () => {
    expect(names({})).toEqual([
      ["cs16", "Dust", "Night"],
      ["quake3", "Duels", "The Yard"],
      ["hldm"],
      ["dod"],
      ["et"],
      ["openarena"],
    ]);
    expect(blocks(all, { ...none, query: "yard" }).map((block) => block.online)).toEqual([
      { servers: 2, people: 12 },
      { servers: 2, people: 10 },
      { servers: 0, people: 0 },
      { servers: 0, people: 0 },
      { servers: 0, people: 0 },
      { servers: 0, people: 0 },
    ]);
  });

  it("shows one game's block alone once one of its modes is chosen", () => {
    expect(names({ mode: "q3duel" })).toEqual([["quake3", "Duels"]]);
    expect(names({ mode: "zombie" })).toEqual([["cs16", "Night"]]);
    expect(names({ mode: "unknown" })).toEqual([["cs16"], ["quake3"], ["hldm"], ["dod"], ["et"], ["openarena"]]);
  });

  it("says which files a Quake III Arena server runs on, and finds servers by it", () => {
    const flags = arena({ id: "flag000000", name: "Flags", mode: "q3ctf", edition: "full" });
    expect([yard, flags, dust].map(modeText)).toEqual([
      "Free for All · Demo",
      "Capture the Flag · Full game",
      "Classic",
    ]);
    expect(modeText(arena({ edition: undefined }))).toBe("Free for All");
    expect(visible([yard, flags, dust], { ...none, query: "full game" }).map((s) => s.name)).toEqual(["Flags"]);
  });

  it("says why a block is empty", () => {
    expect(blocks([dust], none)[1]?.note).toBe(
      "No Quake III Arena servers online right now. Host one, and it shows up here.",
    );
    expect(blocks(all, { ...none, query: "tourney" }).map((block) => block.note)).toEqual([
      "None of the 2 servers match.",
      "",
      "No Half-Life Deathmatch servers online right now. Host one, and it shows up here.",
      "No Day of Defeat servers online right now. Host one, and it shows up here.",
      "No Wolfenstein: Enemy Territory servers online right now. Host one, and it shows up here.",
      "No OpenArena servers online right now. Host one, and it shows up here.",
    ]);
    expect(blocks([dust], { ...none, query: "nuke" })[0]?.note).toBe("The one server online doesn't match.");
  });

  it("knows each mode's game, and every game and mode the registry lists", () => {
    expect(GAME_ORDER).toEqual([...LISTED_GAMES]);
    for (const mode of GAME_MODES) expect(gameOfMode(mode)).toBe("cs16");
    for (const mode of QUAKE3_MODES) expect(gameOfMode(mode)).toBe("quake3");
    for (const mode of HLDM_MODES) expect(gameOfMode(mode)).toBe("hldm");
    for (const mode of DOD_MODES) expect(gameOfMode(mode)).toBe("dod");
    for (const mode of ET_MODES) expect(gameOfMode(mode)).toBe("et");
    for (const mode of OPENARENA_MODES) expect(gameOfMode(mode)).toBe("openarena");
    expect([gameOfMode("all"), gameOfMode("unknown")]).toEqual([undefined, undefined]);
    const lost = (Object.keys(MODES) as (keyof typeof MODES)[]).filter((mode) => !gameOfMode(mode));
    expect(lost).toEqual(["unknown"]);
    expect(readView("?mode=q3ctf").mode).toBe("q3ctf");
  });
});

it("asks the registry for its list at the path the Worker serves", () => {
  expect(LIST_PATH).toBe(REGISTRY_PATH + ALL_GAMES_QUERY);
});
