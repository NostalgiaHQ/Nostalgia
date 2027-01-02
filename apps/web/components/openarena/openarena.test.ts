import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { compile } from "sass";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CHARACTERS } from "@/lib/openarena/characters";
import { previewMoment } from "@/lib/openarena/hud/preview";
import { startSetup } from "@/lib/openarena/setup";
import { Store } from "@/lib/shared/store";
import { Cast } from "./Cast";
import { coloursOf } from "./colours";
import { Menu } from "./Menu";
import { OpenArenaOffline } from "./OpenArenaOffline";
import { Settings } from "./Settings";
import { SetupForm } from "./SetupForm";
import { Sides } from "./Sides";
import { waitOf } from "./waiting";

const nothing = () => {};
const linkTo = (moment: Parameters<typeof previewMoment>[0]) => ({
  store: new Store(previewMoment(moment, 0)),
  portraits: async () => null,
  say: nothing,
  command: nothing,
  board: nothing,
  show: nothing,
});
const box = { width: 1440, height: 900, ratio: 2 };

describe("the select screen", () => {
  it("offers every character once, with the chosen one checked, and takes its colours", () => {
    const html = renderToStaticMarkup(createElement(Cast, { art: "art", value: "merman", onChange: nothing }));
    expect(html.match(/type="radio"/g)).toHaveLength(CHARACTERS.length);
    expect(html.match(/checked=""/g)).toHaveLength(1);
    expect(html).toMatch(/checked="" value="merman"|value="merman" checked=""/);
    expect(coloursOf("merman")).toMatchObject({ "--c": "#1f78e8", "--letters": 6 });
  });

  it("has colours for its buttons when there is no server to join, and nobody chosen", () => {
    const exit = { href: "/", label: "Back" };
    const html = renderToStaticMarkup(createElement(OpenArenaOffline, { message: "Stopped.", exit }));
    expect(html).toMatch(/<main[^>]* style="[^"]*--c-light:#[0-9a-f]{6}/);
  });

  it("folds the HUD's own settings away, and has none without our HUD", () => {
    const show = (hud: boolean) =>
      renderToStaticMarkup(createElement(Settings, { setup: { ...startSetup(), hud }, box, onChange: nothing }));
    expect(show(true)).toMatch(/<details.*List my weapons.*Emoticons in chat.*<\/details>/);
    expect(show(false)).not.toContain("List my weapons");
  });
});

describe("the card before the game", () => {
  const show = (name: string, full: number | null) =>
    renderToStaticMarkup(
      createElement(SetupForm, { setup: { ...startSetup(), name }, box, full, onChange: nothing, onPlay: nothing }),
    );

  it("says that a full server is full, as Play then asks once more", () => {
    expect(show("Tomas", null)).not.toContain("full");
    const html = show("Tomas", 12);
    expect(html).toContain("all 12 places are taken");
    expect(html).toContain("Start anyway");
  });

  it("shows the name as others see it, where the game changes it", () => {
    expect(show("Tomas", null)).not.toContain("Others see");
    expect(show("Žygis", null)).toContain("Others see: Zygis");
  });
});

describe("the wait", () => {
  const files = { received: 41_000_000, total: 82_000_000, download: 80_000_000, name: "oa-1-common.pk3" };

  it("counts the download, and then the map and the join", () => {
    const wait = waitOf({ step: "files", files, played: false }, "Rocket Kitchen", "Strange House");
    expect(wait).toMatchObject({ title: "Downloading the game", count: "41.0 of 82.0 MB", done: 50 });
    expect(wait.steps.map(({ name, state }) => `${name}: ${state}`)).toEqual([
      "Engine: done",
      "Game files: now",
      "Map Strange House: next",
      "Join Rocket Kitchen: next",
    ]);
  });

  it("says when nothing has to come", () => {
    const here = { received: 82_000_000, total: 82_000_000, download: 0, name: null };
    const wait = waitOf({ step: "map", files: here, played: false }, "Rocket Kitchen", "Strange House");
    expect(wait).toMatchObject({ title: "Joining Rocket Kitchen", count: null });
    expect(wait.steps[1]).toMatchObject({ note: "on this device", state: "done" });
    expect(wait.note).toContain("Nothing to download");
  });

  it("names the next map, with its files only when they had to be fetched", () => {
    const next = waitOf({ step: "map", files: null, played: true }, "Rocket Kitchen", "Thor’s Valhalla");
    expect(next.title).toBe("Loading the next map");
    expect(next.steps.map(({ step }) => step)).toEqual(["map", "join"]);
    // The server names it only once it is there itself.
    expect(waitOf({ step: "map", files: null, played: true }, "Rocket Kitchen", null).steps[0]?.name).toBe("Map");
    const fetched = waitOf({ step: "files", files, played: true }, "Rocket Kitchen", "Thor’s Valhalla");
    expect(fetched.title).toBe("Downloading the next map");
    expect(fetched.steps[0]).toMatchObject({ name: "Files of Thor’s Valhalla", state: "now" });
  });
});

describe("the Esc menu", () => {
  const props = {
    server: "Rocket Kitchen",
    map: "Strange House",
    art: "art",
    fps: 120,
    ping: 24,
    setup: { ...startSetup(), character: "major" },
    box,
    invite: "",
    onChange: nothing,
    onAdmin: nothing,
    onResume: nothing,
    onLeave: nothing,
  };
  afterEach(() => vi.unstubAllGlobals());

  it("offers the character everywhere, and the sides only where the mode has them", () => {
    vi.stubGlobal("document", { fullscreenEnabled: true, addEventListener: nothing, removeEventListener: nothing });
    const menu = (moment: Parameters<typeof previewMoment>[0]) =>
      renderToStaticMarkup(createElement(Menu, { ...props, link: linkTo(moment) }));
    expect(menu("play")).toContain("Change character<small>Major</small>");
    expect(menu("play")).not.toMatch(/Change side|Join a team/);
    expect(menu("round")).toContain("Change side");
  });

  it("doesn't let a player join the side they are on", () => {
    const html = renderToStaticMarkup(
      createElement(Sides, { link: linkTo("round"), art: "art", onBack: nothing, onChosen: nothing }),
    );
    const halves = [...html.matchAll(/<button[^>]*data-side="(\w+)"[^>]*>/g)];
    expect(halves.map(([, side]) => side)).toEqual(["blue", "red"]);
    expect(halves.filter(([tag]) => tag.includes("disabled"))).toHaveLength(1);
    expect(html).toContain("Your team, ");
    expect(html).toContain("art/liz-red.webp");
  });
});

describe("the page's styles", () => {
  const root = join(import.meta.dirname, "../../../..");
  const css = (file: string) =>
    compile(join(import.meta.dirname, file), {
      loadPaths: [join(root, "node_modules"), join(root, "packages/theme/scss")],
    }).css;

  it("never hide the canvas, only cover it", () => {
    const canvas = /\.canvas \{([^}]*)\}/.exec(css("Select.module.scss"))?.[1] ?? "";
    expect(canvas).toContain("display: block");
    expect(canvas).not.toMatch(/visibility|opacity|display: none/);
  });

  it("dress up only for the players of OpenArena's own site", () => {
    // Anything of the costume outside its selector would show on every server's page.
    for (const file of ["Select", "Cast", "Settings", "WaitPanel", "Menu"]) {
      const rules = [...css(`${file}.module.scss`).matchAll(/([^{}]+)\{([^{}]*)\}/g)];
      const slanted = rules.filter(([, , body]) => /skewx|Anybody|clip-path: polygon/i.test(body!));
      expect(slanted.length, file).toBeGreaterThan(0);
      for (const [, selector] of slanted) expect(selector, file).toMatch(/data-costume="?openarena/);
    }
  });
});
