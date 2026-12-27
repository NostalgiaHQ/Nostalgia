import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ListedGameServer } from "@nostalgia/protocol";
import { describe, expect, it } from "vitest";
import { fillings, type Place, showsServers } from "./pages";

const server = (over: object = {}) =>
  ({
    game: "cs16",
    id: "abcdefghij",
    address: "203.0.113.7:27015",
    country: null,
    name: "<b>Friday</b>",
    map: "de_dust2",
    players: 5,
    bots: 1,
    slots: 22,
    mode: "classic",
    version: "2.0.0",
    since: 0,
    checkedAt: 0,
    fingerprints: ["ab"],
    ...over,
  }) as ListedGameServer;

/** Fills one place, as HTMLRewriter would when `selector` matches it. */
function fillPlace(servers: ListedGameServer[], selector: string, attributes: Record<string, string> = {}) {
  const at = new Map(Object.entries(attributes));
  let text: string | undefined;
  let html = false;
  const place: Place = {
    getAttribute: (name) => at.get(name) ?? null,
    setAttribute: (name, value) => at.set(name, value),
    removeAttribute: (name) => at.delete(name),
    setInnerContent: (content, options) => {
      text = content;
      html = options?.html ?? false;
    },
  };
  const found = fillings(servers).filter((filling) => filling.selector === selector);
  for (const filling of found) filling.write(place);
  return { found: found.length, text, html, attributes: Object.fromEntries(at) };
}

describe("the servers in the pages", () => {
  it("go into a panel for its mode, as escaped HTML, and mark it filled so no script asks again", () => {
    const { text, html, attributes } = fillPlace([server()], "[data-playing]", { "data-playing": "classic" });
    expect(html).toBe(true);
    expect(text).toContain("&lt;b&gt;Friday&lt;/b&gt;");
    expect(attributes).toHaveProperty("data-filled");
    expect(fillPlace([server()], "[data-playing-count]", { "data-playing-count": "all" }).text).toBe(
      "4 players on 1 server",
    );
  });

  it("leave a panel about something unknown alone", () => {
    const { text, attributes } = fillPlace([server()], "[data-playing]", { "data-playing": "hopscotch" });
    expect(text).toBeUndefined();
    expect(attributes).not.toHaveProperty("data-filled");
  });

  it("show the block of a game with servers, and keep one without hidden", () => {
    const servers = [server(), server({ id: "b", name: "Fuller", players: 20 })];
    expect(fillPlace(servers, '[data-block="cs16"]', { hidden: "" }).attributes).not.toHaveProperty("hidden");
    const { text } = fillPlace(servers, '[data-rows="cs16"]');
    expect(text!.indexOf("Fuller")).toBeLessThan(text!.indexOf("Friday"));
    expect(fillPlace(servers, '[data-online="cs16"]').text).toBe("23 players on 2 servers");
    expect(fillPlace(servers, '[data-block="quake3"]').found).toBe(0);
    expect(fillPlace(servers, '[data-people="quake3"]').text).toBe("0 players");
  });

  it("say so when nobody is online", () => {
    expect(fillPlace([], "[data-loading]").text).toBe("No servers online right now.");
    expect(fillPlace([server()], "[data-loading]").text).toBe("");
  });
});

describe("the pages that show servers", () => {
  it("are the ones the Worker runs for", () => {
    const config = readFileSync(join(import.meta.dirname, "..", "wrangler.jsonc"), "utf8");
    expect(config).toContain('"run_worker_first": ["/api/*", "/", "/servers/", "/games/*/"]');
    for (const path of ["/", "/servers/", "/games/zombie-plague/"]) expect(showsServers(path), path).toBe(true);
    for (const path of ["/games/", "/host/", "/servers", "/docs/quake3/", "/play/", "/games/a/b/"])
      expect(showsServers(path), path).toBe(false);
  });

  it("have the places this fills", () => {
    const site = join(import.meta.dirname, "..", "..", "site", "src");
    const source = ["pages/servers.astro", "components/PlayingNow.astro"].map((file) => {
      expect(existsSync(join(site, file))).toBe(true);
      return readFileSync(join(site, file), "utf8");
    });
    const marks = new Set(
      fillings([server(), server({ game: "quake3", mode: "q3ffa" })]).map(
        ({ selector }) => /data-[a-z-]+/.exec(selector)![0],
      ),
    );
    for (const mark of marks) expect(source.join("\n"), mark).toContain(mark);
  });
});
