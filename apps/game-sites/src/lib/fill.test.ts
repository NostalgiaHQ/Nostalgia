import type { ListedGameServer } from "@nostalgia/protocol";
import { GAME_SITES, type GameSite } from "@nostalgia/protocol/gameSites";
import { describe, expect, it } from "vitest";
import { fillings } from "./fill";
import { route } from "./route";

const server = {
  game: "quake3",
  address: "203.0.113.7:27960",
  country: "SE",
  name: `<img src=x onerror="alert(1)">`,
  map: "q3dm17",
  players: 3,
  bots: 0,
  slots: 12,
  mode: "q3ffa",
  fingerprints: ["ab"],
} as ListedGameServer;

function fill(
  servers: ListedGameServer[],
  selector: string,
  attributes: Record<string, string> = {},
  site: GameSite = GAME_SITES.quake,
) {
  const at = new Map(Object.entries(attributes));
  let content = "";
  const filling = fillings(site, servers).find((one) => one.selector === selector)!;
  filling.write({
    getAttribute: (name) => at.get(name) ?? null,
    setAttribute: (name, value) => at.set(name, value),
    removeAttribute: (name) => at.delete(name),
    setInnerContent: (text) => (content = text),
  });
  return { content, attributes: Object.fromEntries(at) };
}

describe("the servers in the page", () => {
  it("lead to the main site's play page, told which site they come from", () => {
    const link = "https://nostalgia-games-server.download/play/quake3/?server=203.0.113.7:27960&amp;from=quake";
    expect(fill([server], "[data-rows]").content).toContain(link);
    expect(fill([server], "[data-bar]").content).toContain(link);
    expect(fill([server], "[data-quick]", { hidden: "" }).attributes).toEqual({ href: link.replace("&amp;", "&") });
  });
  it("ask for the password of a server that has one, which Quick play passes by", () => {
    const locked = { ...server, locked: true, players: 9, address: "203.0.113.9:27960" } as ListedGameServer;
    expect(fill([locked], "[data-rows]").content).toMatch(/Enter password.*/);
    expect(fill([locked], "[data-bar]").content).toContain("Enter password");
    expect(fill([server], "[data-rows]").content).not.toMatch(/password/i);
    expect(fill([locked], "[data-quick]", { hidden: "" }).attributes).toEqual({ hidden: "" });
    expect(fill([locked, server], "[data-quick]", { hidden: "" }).attributes.href).toContain(server.address);
  });
  it("can't bring HTML of their own", () => {
    for (const place of ["[data-rows]", "[data-bar]"])
      expect(fill([server], place).content).not.toContain("<img src=x");
  });
  it("say when there are none, one or more", () => {
    const state = (servers: ListedGameServer[]) => fill(servers, "[data-servers]").attributes["data-servers"];
    expect(state([])).toBe("none");
    expect(state([server])).toBe("one");
    expect(state([server, { ...server, address: "203.0.113.8:27960" }])).toBe("list");
    expect(fill([], "[data-quick]", { hidden: "" }).attributes).toEqual({ hidden: "" });
  });
});

describe("Enemy Territory's radio", () => {
  const site = GAME_SITES.enemyterritory;
  const tuned = {
    ...server,
    game: "et",
    mode: "etobj",
    map: "goldrush",
    players: 6,
    bots: 2,
    slots: 16,
  } as ListedGameServer;
  const list = [
    { ...tuned, address: "203.0.113.8:27960", name: "Fuller", players: 12, map: "oasis" },
    tuned,
    { ...tuned, address: "203.0.113.9:27960", name: "Quiet", players: 0, bots: 0 },
  ];
  const at = (selector: string, attributes = {}) => fill(list, selector, attributes, site);

  it("lists the servers with the maps' own names and a way to join, and says nothing of the mode", () => {
    const { content } = at("[data-rows]");
    expect(content).toContain('<td class="map">Gold Rush</td>');
    expect(content).toContain("/play/et/?server=203.0.113.7:27960&amp;from=enemyterritory");
    expect(content).toContain("4 + 2 bots of 16");
    expect(content).not.toContain("Objective");
    expect(content).not.toContain("<img src=x");
  });
  it("has a station for each server in the list's order, and the needle on the chosen one", () => {
    const { content } = at("[data-stations]");
    expect([...content.matchAll(/data-st="([\d.]+):/g)].map(([, address]) => address)).toEqual([
      "203.0.113.8",
      "203.0.113.7",
      "203.0.113.9",
    ]);
    expect(content).not.toContain("<img src=x");
    expect(at("[data-dial]").attributes).toEqual({ style: "--at:0.0000" });
    const full = { ...list[0]!, players: 16 };
    expect(fill([full, tuned], "[data-dial]", {}, site).attributes).toEqual({ style: "--at:1.0000" });
  });
  it("has a key for each of the six maps, with how many servers are on it", () => {
    const { content } = at("[data-tabs]");
    expect(content.match(/<button/g)).toHaveLength(7);
    expect(content).toContain('data-map="" aria-pressed="true">All<small>3</small>');
    expect(content).toContain('data-map="goldrush" aria-pressed="false">Gold Rush<small>2</small>');
    expect(at("[data-map-count]", { "data-map-count": "goldrush" }).content).toBe("2 servers");
    expect(at("[data-map-count]", { "data-map-count": "radar" }).content).toBe("No servers now");
  });
  it("counts servers and people on its drums", () => {
    const shows = (what: string) =>
      [...at("[data-drums]", { "data-drums": what }).content.matchAll(/--n:(\d)/g)].map(([, digit]) => digit).join("");
    expect(shows("servers")).toBe("003");
    expect(shows("people")).toBe("014");
  });
  it("shows how full the chosen server is, however many it holds", () => {
    expect(at("[data-bar]").content).toContain('aria-label="10 + 2 bots of 16 places taken"');
    for (const slots of [2, 7, 32]) {
      const { content } = fill([{ ...tuned, players: slots - 1, bots: 0, slots }], "[data-bar]", {}, site);
      expect(content).toContain(`${slots - 1} of ${slots} places taken`);
      expect(content).not.toContain("NaN");
    }
  });
});

describe("OpenArena's stage", () => {
  const site = GAME_SITES.openarena;
  const duel = {
    ...server,
    game: "openarena",
    mode: "oaduel",
    map: "oa_minia",
    players: 5,
    bots: 1,
    slots: 8,
  } as ListedGameServer;
  const at = (servers: ListedGameServer[], selector: string) => fill(servers, selector, {}, site);

  it("lists the servers with their maps' own names and a way to join, as the site's visitor", () => {
    const { content } = at([duel], "[data-rows]");
    expect(content).toContain('<td class="map">Kit’s Mini Arena</td>');
    expect(content).toContain('<td class="mode">Tournament</td>');
    expect(content).toContain("/play/openarena/?server=203.0.113.7:27960&amp;from=openarena");
    expect(content).toContain("4 + 1 bot of 8");
    for (const place of ["[data-rows]", "[data-bar]"]) expect(at([duel], place).content).not.toContain("<img src=x");
  });
  it("shows the fighter of the chosen server's mode, and the penguin with no servers or an unknown mode", () => {
    expect(at([duel], "[data-look]").attributes).toEqual({ "data-look": "oaduel" });
    expect(at([duel], "[data-figure]").attributes).toEqual({ src: "/fighters/liz.webp" });
    const unknown = { ...duel, mode: "unknown" } as ListedGameServer;
    for (const servers of [[], [unknown]]) {
      expect(at(servers, "[data-look]").attributes).toEqual({ "data-look": "oaffa" });
      expect(at(servers, "[data-figure]").attributes).toEqual({ src: "/fighters/penguin.webp" });
    }
  });
  it("has no way into a full server, and says when one asks for a password", () => {
    const full = { ...duel, players: 8, bots: 0 };
    for (const place of ["[data-rows]", "[data-bar]"]) expect(at([full], place).content).not.toContain("<a ");
    expect(at([full], "[data-bar]").content).toContain("Full");
    expect(at([{ ...duel, locked: true }], "[data-bar]").content).toContain("Enter password");
  });
});

describe("the domains", () => {
  const at = (url: string) => route(new URL(url));
  it("each open their own site", () => {
    expect(at("https://browser-quake.win/")).toMatchObject({ kind: "page", site: { id: "quake" } });
    expect(at("https://browser-halflife.win/")).toMatchObject({ kind: "page", site: { id: "halflife" } });
    expect(at("https://browser-dayofdefeat.win/")).toMatchObject({ kind: "page", site: { id: "dayofdefeat" } });
    expect(at("https://browser-enemy-territory.win/")).toMatchObject({ kind: "page", site: { id: "enemyterritory" } });
    expect(at("https://browser-openarena.win/")).toMatchObject({ kind: "page", site: { id: "openarena" } });
  });
  it("send HTTP to HTTPS, and a site's folder to its own domain", () => {
    expect(at("http://browser-quake.win/?a=1")).toEqual({ kind: "redirect", to: "https://browser-quake.win/?a=1" });
    expect(at("https://browser-quake.win/cstrike/")).toEqual({ kind: "redirect", to: "https://browser-cstrike.win/" });
  });
  it("name their own address in the sitemap and robots.txt", () => {
    expect(at("https://browser-cstrike.win/sitemap.xml")).toMatchObject({
      body: expect.stringContaining("<loc>https://browser-cstrike.win/</loc>"),
    });
    expect(at("https://browser-quake.win/robots.txt")).toMatchObject({
      body: expect.stringContaining("https://browser-quake.win/sitemap.xml"),
    });
  });
  it("have frag16.com among them, with every game's servers", () => {
    expect(at("https://frag16.com/")).toMatchObject({ kind: "page", site: { id: "frag16" } });
    expect(at("http://frag16.com/")).toEqual({ kind: "redirect", to: "https://frag16.com/" });
    expect(at("https://frag16.com/quake/")).toEqual({ kind: "redirect", to: "https://browser-quake.win/" });
    expect(at("https://frag16.com/api/servers")).toEqual({ kind: "list" });
    expect(at("https://frag16.com/favicon.ico")).toEqual({ kind: "file", path: "/frag16.ico" });
  });
  it("lead frag16.com's old addresses to where those pages are now", () => {
    const to = (path: string) => at(`https://frag16.com${path}`);
    for (const path of ["/servers/", "/servers"])
      expect(to(path)).toEqual({ kind: "redirect", to: "https://frag16.com/" });
    for (const path of ["/games/quake-3/", "/docs/", "/host/", "/downloads/", "/install.sh", "/play/?server=a%3A1"])
      expect(to(path)).toEqual({ kind: "redirect", to: `https://nostalgia-games-server.download${path}` });
    expect(to("/playground/")).toEqual({ kind: "file" });
    expect(at("https://browser-quake.win/docs/")).toEqual({ kind: "file" });
  });
  it("open by folder in local development", () => {
    expect(at("http://localhost:8787/frag16/")).toMatchObject({ kind: "page", site: { id: "frag16" } });
    expect(at("http://localhost:8787/halflife/")).toMatchObject({ kind: "page", site: { id: "halflife" } });
  });
});
