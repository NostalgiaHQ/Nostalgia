import { existsSync } from "node:fs";
import { join } from "node:path";
import type { ListedGameServer } from "@nostalgia/protocol";
import { describe, expect, it } from "vitest";
import { guideTo, isPlaying, PANEL_ROWS, playingCount, playingRows, serverRow } from "./rows";
import { GAME_ORDER } from "./servers";

const server = (over: Partial<ListedGameServer> = {}): ListedGameServer =>
  ({
    game: "cs16",
    id: "abcdefghij",
    address: "203.0.113.7:27015",
    country: "LT",
    name: "Friday Night",
    map: "de_dust2",
    players: 12,
    bots: 2,
    slots: 22,
    mode: "classic",
    version: "2.0.0",
    since: 0,
    checkedAt: 0,
    fingerprints: ["ab"],
    ...over,
  }) as ListedGameServer;
const row = (over?: Partial<ListedGameServer>) => String(serverRow(server(over)));
const panel = (servers: ListedGameServer[], playing: Parameters<typeof playingRows>[1]) =>
  String(playingRows(servers, playing));

describe("a row of the Servers page", () => {
  it("says everything a player chooses by, with no script", () => {
    const text = row();
    for (const part of [
      "<strong>Friday Night</strong>",
      "Classic",
      "<span>de_dust2</span>",
      "<code>203.0.113.7:27015</code>",
      "10 + 2 bots / 22",
      'alt="Hosted in Lithuania"',
      'href="/play/?server=203.0.113.7:27015" rel="nofollow"',
    ])
      expect(text).toContain(part);
  });

  it("shows a host's text as text", () => {
    const text = row({ name: "<script>alert(1)</script>", map: 'x"onload="y', address: "<b>", version: "<i>" });
    expect(text).not.toMatch(/<script|<b>&|<i>\s*<\/span>|"onload="/);
    expect(text).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  it("offers Play only where a browser can join", () => {
    expect(row({ fingerprints: undefined })).not.toContain("/play/");
    expect(row({ game: "quake3", mode: "q3ffa", map: "q3dm17" })).toContain("/play/quake3/?server=");
    expect(row({ game: "openarena", mode: "oaffa", map: "oa_dm1" })).toContain("/play/openarena/?server=");
    const crossfire = row({ game: "hldm", mode: "hltdm", map: "crossfire" });
    expect(crossfire).toContain('data-kind="hldm"');
    expect(crossfire).toContain("#mode-hltdm");
  });

  it("marks a server with a password, and has its button ask for it", () => {
    const locked = row({ locked: true });
    expect(locked).toContain("Password</span>");
    expect(locked).toMatch(/Enter password<span class="sr-only"> on Friday Night/);
    expect(locked).not.toContain(">Play<");
    expect(row()).not.toMatch(/password/i);
    const playing = panel([server({ locked: true })], "all");
    expect(playing).toContain("10 + 2 bots / 22 · Password");
  });

  it("puts a map without a picture on a name tile", () => {
    expect(row()).toContain('<img class="srv-thumb" src="/maps/');
    expect(row({ map: "zm_unheard_of" })).toContain("srv-tile");
  });
});

describe("the playing-now panel", () => {
  const many = [
    server({ name: "Quiet", players: 1, bots: 0 }),
    server({ name: "Undead", mode: "zombie", players: 20, bots: 0 }),
    server({ name: "Rail", game: "quake3", mode: "q3duel", map: "q3dm17", players: 2, bots: 0 } as never),
  ];

  it("lists the fullest first, with the mode where servers differ in it", () => {
    const text = panel(many, "all");
    expect(text.indexOf("Undead")).toBeLessThan(text.indexOf("Rail"));
    expect(text.indexOf("Rail")).toBeLessThan(text.indexOf("Quiet"));
    expect(text).toContain("Zombie Plague · de_dust2 · 20 / 22");
    expect(text).toContain('src="/art/q3duel.webp"');
  });

  it("keeps to its mode or its game", () => {
    expect(panel(many, "zombie")).toContain("Undead");
    expect(panel(many, "zombie")).not.toContain("Quiet");
    expect(panel(many, "quake3").match(/now-row/g)).toHaveLength(1);
    expect(playingCount(many, "zombie")).toBe("20 players on 1 server");
    expect(playingCount(many, "all")).toBe("23 players on 3 servers");
  });

  it("stops at its length and links to the rest, or says there are none", () => {
    const full = Array.from({ length: PANEL_ROWS + 2 }, (_, i) => server({ id: `s${i}`, name: `S${i}` }));
    expect(panel(full, "all").match(/now-row/g)).toHaveLength(PANEL_ROWS);
    expect(panel(full, "classic")).toContain('<a href="/servers/?mode=classic">2 more servers</a>');
    expect(panel([], "gungame")).toContain("No GunGame servers online right now.");
    expect(panel([], "all")).toContain("No servers online right now.");
  });

  it("sends a server without browser play to the list", () => {
    expect(panel([server({ fingerprints: undefined })], "classic")).toContain('href="/servers/?mode=classic">Details');
  });

  it("knows what a panel can be about", () => {
    for (const value of [
      "all",
      "cs16",
      "quake3",
      "hldm",
      "dod",
      "et",
      "openarena",
      "zombie",
      "q3ctf",
      "dodrealism",
      "etobj",
      "oaelim",
    ])
      expect(isPlaying(value)).toBe(true);
    for (const value of [null, "", "toString", "de_dust2"]) expect(isPlaying(value)).toBe(false);
  });
});

describe("the guide to hosting what a page is about", () => {
  it("is their own for the games that have one, and the Host page for the other games, by the game or one of its modes", () => {
    for (const playing of ["quake3", "q3ctf"] as const) expect(guideTo(playing)).toBe("/docs/quake3/");
    for (const playing of ["et", "etobj"] as const) expect(guideTo(playing)).toBe("/docs/enemy-territory/");
    for (const playing of ["openarena", "oactf"] as const) expect(guideTo(playing)).toBe("/docs/openarena/");
    for (const playing of ["cs16", "classic", "zombie", "hldm", "hllms", "dod", "dodtdm", "all"] as const)
      expect(guideTo(playing)).toBe("/host/");
  });

  it("is a page of the site for every game", () => {
    const src = join(import.meta.dirname, "..");
    for (const game of GAME_ORDER) {
      const guide = guideTo(game).slice(1, -1);
      const page = guide.startsWith("docs/") ? `content/${guide}.md` : `pages/${guide}.astro`;
      expect(existsSync(join(src, page)), page).toBe(true);
    }
  });
});
