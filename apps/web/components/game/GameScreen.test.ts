import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { memoryStorage, openProfileBook } from "../../lib/game/setup/profileBook";
import { newProfile } from "../../lib/game/setup/profiles";
import { addProfile } from "../../lib/game/setup/profileStore";
import type { PasswordDoor } from "../../lib/game/serverPassword";
import { GameScreen, type GameServerInfo } from "./GameScreen";

function screen(mode: GameServerInfo["mode"], setup = true, password?: PasswordDoor) {
  const local = memoryStorage();
  addProfile(local, newProfile("player", "Player", [], 1));
  const book = openProfileBook({ local, session: memoryStorage(), server: "test" });
  return renderToStaticMarkup(
    createElement(GameScreen, {
      server: { id: "test", name: "Test", map: "de_dust2", players: 2, slots: 16, region: null, amxx: true, mode },
      name: "Player",
      contentBase: "content/",
      bridge: { kind: "host", url: "https://example.test/connect" },
      exit: { href: "/", label: "Back" },
      pictures: "/maps",
      setup: setup ? { book } : undefined,
      password,
    }),
  );
}

const door = (kept?: string): PasswordDoor => ({
  kept: () => kept,
  keep() {},
  forget() {},
  ask: async () => "right",
});

it("asks for a server's password before anything else", () => {
  const html = screen("classic", true, door());
  expect(html).toContain("This server has a password");
  expect(html).not.toContain("Before you play");
  // One typed in this tab before is checked first.
  const back = screen("classic", true, door("dust-friday"));
  expect(back).not.toContain("This server has a password");
  expect(back).not.toContain("Before you play");
  expect(back).not.toContain("dust-friday");
});

const MODES = [
  ["classic", "desert-squad.webp", "Counter-Strike 1.6"],
  ["csdm", "dead-heat.webp", "Deathmatch"],
  ["gungame", "switchback.webp", "Race to the knife"],
  ["war3", "winter-squad.webp", "war3-scoreboard.webp"],
  ["zombie", "outbreak-squad.webp", "quarantine.webp"],
] as const;

it.each(MODES)("shows only %s's wallpaper behind the setup window", (mode, image, title) => {
  const html = screen(mode);
  expect(html).toContain("Before you play");
  const backdrop = html.split("<dialog")[0]!;
  expect(backdrop).toContain(`data-mode="${mode}"`);
  expect(backdrop).toContain(`/maps/${image}`);
  // The window would cover half of it.
  expect(backdrop).not.toContain(title);
  expect(backdrop).not.toContain('role="status"');
  expect(backdrop).not.toContain("Joining server");
  expect(backdrop).not.toContain("Cancel");
});

it.each(MODES)("shows %s's wallpaper and title while joining", (mode, image, title) => {
  const html = screen(mode, false);
  expect(html).toContain(`/maps/${image}`);
  expect(html).toContain(title);
});

it("gives a server that names no mode the game's wallpaper and name", () => {
  const html = screen("unknown", false);
  expect(html).toContain("/maps/desert-squad.webp");
  expect(html).toContain("Counter-<i>Strike</i>");
  expect(html).not.toContain(">Classic<");
});

it.each(["classic", "csdm", "gungame", "war3", "zombie", "unknown"] as const)(
  "shows the map, the join's progress and Cancel on %s's wallpaper",
  (mode) => {
    const html = screen(mode, false);
    expect(html).toContain('role="status"');
    expect(html).toContain("Joining server");
    expect(html).toContain("/maps/de_dust2.backdrop.jpg");
    expect(html).toContain("<b>de_dust2</b>");
    expect(html).toContain("Test · Bomb defusal · 2 of 16 players");
    expect(html).toContain("Cancel");
  },
);

it("puts the settings and the loading screen in glass, in the mode's colours", () => {
  expect(screen("zombie")).toMatch(/<div [^>]*data-phase="loading" data-mode="zombie"/);
  expect(screen("zombie")).toMatch(/<dialog class="glass /);
  expect(screen("zombie", false)).toMatch(/class="glass [^"]*"[^>]*role="status"|role="status"[^>]*class="glass /);
});
