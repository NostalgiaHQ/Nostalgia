import type { ListedGameServer } from "@nostalgia/protocol";
import { GAME_SITES } from "@nostalgia/protocol/gameSites";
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

function fill(servers: ListedGameServer[], selector: string, attributes: Record<string, string> = {}) {
  const at = new Map(Object.entries(attributes));
  let content = "";
  const filling = fillings(GAME_SITES.quake, servers).find((one) => one.selector === selector)!;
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

describe("the domains", () => {
  const at = (url: string) => route(new URL(url));
  it("each open their own site", () => {
    expect(at("https://browser-quake.win/")).toMatchObject({ kind: "page", site: { id: "quake" } });
    expect(at("https://browser-halflife.win/")).toMatchObject({ kind: "page", site: { id: "halflife" } });
    expect(at("https://browser-dayofdefeat.win/")).toMatchObject({ kind: "page", site: { id: "dayofdefeat" } });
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
  it("open by folder in local development", () => {
    expect(at("http://localhost:8787/halflife/")).toMatchObject({ kind: "page", site: { id: "halflife" } });
  });
});
