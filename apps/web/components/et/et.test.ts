import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readAddress } from "@/lib/et/hud/preview/address";
import { withAdminPreview } from "@/lib/et/hud/preview/admin";
import { previewHud } from "@/lib/et/hud/preview/hud";
import { sceneOf } from "@/lib/et/hud/preview/moments";
import { type EtSetup, startSetup } from "@/lib/et/setup";
import { NEEDS_MOUSE } from "@/lib/et/tab";
import { EtOffline } from "./EtOffline";
import { ET_WINDOW, EtScreen, type EtScreenProps } from "./EtScreen";
import { GameMenu, type GameMenuProps } from "./GameMenu";
import { KeysWindow } from "./KeysWindow";
import { SetupRows } from "./SetupRows";

const nothing = () => {};
const box = { width: 1440, height: 900, ratio: 2 };
const setup: EtSetup = startSetup(() => 0);
const exit = { href: "/", label: "Back to the server" };

beforeEach(() => {
  const listens = { addEventListener: nothing, removeEventListener: nothing };
  vi.stubGlobal("document", { ...listens, fullscreenEnabled: true, pointerLockElement: null, fullscreenElement: null });
  vi.stubGlobal("window", { ...listens, innerWidth: 1440, innerHeight: 900, devicePixelRatio: 2 });
});
afterEach(() => vi.unstubAllGlobals());

describe("the page before a game", () => {
  const props: EtScreenProps = {
    server: { name: "Night Shift", map: "oasis", players: 3, slots: 16, modeName: "Objective" },
    picture: null,
    setup,
    licence: { title: "A licence", text: "Words" },
    keep: nothing,
    open: () => {
      throw new Error("Not before Play");
    },
    look: async () => null,
    invite: "",
    exit,
  };
  const page = (more: Partial<EtScreenProps> = {}) =>
    renderToStaticMarkup(createElement(EtScreen, { ...props, ...more }));

  it("has the server with its map and players, and the player's setup", () => {
    const html = page();
    for (const words of [
      "Night Shift",
      "oasis",
      "3 of 16",
      "Enemy Territory, Objective",
      `value="${setup.name}"`,
      "Play",
    ])
      expect(html).toContain(words);
  });

  it("leads to the keys and the licence", () => {
    expect([...page().matchAll(/<button type="button" class="_link[^>]*>([^<]*)</g)].map(([, name]) => name)).toEqual([
      "Keys",
      "Licence",
    ]);
  });

  it("says before anything loads that the server is full, and lets them try", () => {
    const html = page({ server: { ...props.server, players: 16 } });
    expect(html).toMatch(/role="alert">The server is full: all 16 places are taken\./);
    expect(html).toContain("Start anyway <kbd>Enter</kbd>");
    expect(page()).not.toContain("full");
  });

  it("has the canvas from the start, outside of the element that a site dresses", () => {
    const [before, dressed = ""] = page().split(ET_WINDOW);
    expect(before).toContain('<canvas id="canvas"');
    expect(before).not.toContain("hidden");
    expect(dressed).toContain("Before you play");
  });

  it("asks a player who comes from the game client for nothing", () => {
    expect(page({ client: { quit: { run: nothing } } })).not.toContain("Before you play");
  });

  it("asks for the server's password before anything else", () => {
    const door = { kept: () => undefined, keep: nothing, forget: nothing, ask: async () => "wrong" as const };
    const html = page({ password: door });
    expect(html).toContain('type="password"');
    expect(html).not.toContain("Before you play");
  });
});

describe("the page without a game", () => {
  const page = (message: string) => renderToStaticMarkup(createElement(EtOffline, { message, exit }));

  it("offers another try, but not where the device has no mouse", () => {
    expect(page("The server is stopped.")).toMatch(/Nothing to join.*The server is stopped\..*Try again/s);
    expect(page(NEEDS_MOUSE)).toMatch(/keyboard and a mouse/);
    expect(page(NEEDS_MOUSE)).not.toContain("Try again");
    expect(page(NEEDS_MOUSE)).toContain(ET_WINDOW);
  });
});

describe("the keys", () => {
  const html = renderToStaticMarkup(createElement(KeysWindow, { onClose: nothing }));

  it("are listed with what they do", () => {
    expect(html).toMatch(/<kbd>W<\/kbd>.*?<kbd>A<\/kbd>.*?<kbd>S<\/kbd>.*?<kbd>D<\/kbd>.*?<dd>Walk<\/dd>/s);
    expect(html).toMatch(/<kbd>Num 1<\/kbd><\/span><span>to <kbd>Num 8<\/kbd>/);
    expect(html).toContain("They go by their place");
  });
});

describe("the settings", () => {
  it("have a control for all of the setup but the name and what they joined as", () => {
    const html = renderToStaticMarkup(createElement(SetupRows, { setup, box, onChange: nothing }));
    const labels = [...html.matchAll(/(?:role="radiogroup"|role="switch"|type="range")[^>]*?aria-label="([^"]+)"/g)];
    expect(labels.map(([, label]) => label)).toEqual([
      "Picture size",
      "Field of view",
      "Mouse sensitivity",
      "Inverted mouse",
      "Volume",
      "Show my weapon",
      "FPS counter",
      "Emoticons in chat",
    ]);
    expect(labels.length).toBe(Object.keys(setup).length - 2);
  });
});

describe("the Esc menu", () => {
  const menu = (view: string, is: string, more: Partial<GameMenuProps> = {}) =>
    renderToStaticMarkup(
      createElement(GameMenu, {
        server: "Night Shift",
        map: "Siwa Oasis",
        fps: 60,
        ping: 23,
        setup,
        box,
        invite: "",
        hud: previewHud(sceneOf(readAddress({ view, is })).match),
        over: false,
        onChange: nothing,
        onAsk: nothing,
        onAdmin: nothing,
        onRead: nothing,
        onResume: nothing,
        onLeave: nothing,
        ...more,
      }),
    );

  it("leads to the side and the class with what they are now, the scores and the licence", () => {
    const html = menu("scores", "now");
    expect(html).toMatch(/Side, class and weapon<small>Allies, Engineer/);
    expect(html).toContain("Scores<kbd>Tab</kbd>");
    expect(html).toContain("Licence of the game");
    expect(html).toContain("Keys<small>What each one does");
    expect(html).toContain("Leave server");
    expect(menu("join", "watching")).toContain("<small>You watch</small>");
  });

  it("offers a vote only where the server allows one, and none while one is on", () => {
    expect(menu("scores", "now")).not.toContain("Call a vote");
    expect(menu("vote", "calls")).toContain("Call a vote<small>Map, sides, a new start");
    const { match } = sceneOf(readAddress({ view: "ask", is: "vote" }));
    const hud = previewHud({ ...match, rules: { ...match.rules, voteflags: "0" } });
    expect(menu("ask", "vote", { hud })).toMatch(/<button[^>]*disabled=""[^>]*>.*?Call a vote<small>One is on now/s);
  });

  it("has the admins' bar for those with a role", () => {
    expect(menu("scores", "now")).not.toContain("Admin menu");
    const hud = previewHud(withAdminPreview(sceneOf(readAddress({ view: "scores", is: "now" })).match));
    expect(menu("scores", "now", { hud })).toContain("Admin menu<kbd>~</kbd>");
  });

  it("has nothing to join or to count once the match is over", () => {
    const html = menu("end", "all", { over: true });
    expect(html).toContain("The match is over");
    expect(html).not.toMatch(/Side, class|Scores|Call a vote/);
  });

  it("offers full screen on a page, and quitting in the game client instead", () => {
    expect(menu("scores", "now", { onFullscreen: nothing })).toContain("Full screen");
    const client = menu("scores", "now", { quit: { run: nothing, keys: "⌘Q" } });
    expect(client).not.toContain("ull screen");
    expect(client).toContain("Quit Nostalgia<kbd>⌘Q</kbd>");
  });
});
