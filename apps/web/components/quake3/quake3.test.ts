import type { HudState } from "@/lib/quake3/hud/match";
import { withAdminPreview } from "@/lib/quake3/hud/adminPreview";
import { previewArena } from "@/lib/quake3/hud/preview";
import { previewTeam } from "@/lib/quake3/hud/teamPreview";
import { Store } from "@/lib/shared/store";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { startSetup } from "@/lib/quake3/setup";
import { GameMenu } from "./GameMenu";
import { busyWords } from "./OwnFileCard";
import { sizeNote } from "./SetupRows";

describe("the picture size's note", () => {
  it("says what it draws in this window and how much lighter that is", () => {
    const box = { width: 1440, height: 900, ratio: 2 };
    expect(sizeNote("720", box)).toMatchObject({ size: "1152 × 720", note: expect.stringContaining("6.3× fewer") });
    expect(sizeNote("native", box)).toEqual({ size: "2880 × 1800", note: "every pixel this window has.", share: 1 });
  });

  it("doesn't promise frames where a size draws every pixel anyway", () => {
    expect(sizeNote("1080", { width: 1280, height: 720, ratio: 1 }).share).toBe(1);
  });
});

it("the player's own file fills the bar once over its check and its copy", () => {
  const share = (step: "checking" | "keeping", bytes: number) => busyWords({ step, bytes }, 200).share;
  expect([share("checking", 0), share("checking", 200), share("keeping", 0), share("keeping", 200)]).toEqual([
    0, 0.5, 0.5, 1,
  ]);
  expect(busyWords({ step: "checking", bytes: 221_000_000 }, 479_493_658).count).toBe("221 of 479 MB");
  expect(busyWords({ step: "keeping", bytes: 0 }, 200).title).toBe("Keeping it in this browser");
  expect(busyWords({ step: "keeping", bytes: 0 }, 200, "Nostalgia").title).toBe("Keeping it in Nostalgia");
});

describe("the Esc menu", () => {
  const nothing = () => {};
  const props = {
    server: "Railgun Lounge",
    map: "q3dm17",
    fps: 60,
    ping: 20,
    setup: startSetup(() => 0),
    box: { width: 1440, height: 900, ratio: 2 },
    invite: "",
    link: undefined,
    onChange: nothing,
    onAdmin: nothing,
    onResume: nothing,
    onLeave: nothing,
  };
  afterEach(() => vi.unstubAllGlobals());

  it("offers full screen on a page, and quitting in the game client instead", () => {
    vi.stubGlobal("document", { fullscreenEnabled: true, addEventListener: nothing, removeEventListener: nothing });
    const page = renderToStaticMarkup(createElement(GameMenu, { ...props, onFullscreen: nothing }));
    expect(page).toContain("Full screen");
    expect(page).not.toContain("Quit Nostalgia");
    const client = renderToStaticMarkup(createElement(GameMenu, { ...props, quit: { run: nothing, keys: "⌘Q" } }));
    expect(client).not.toContain("ull screen");
    expect(client).toContain("Quit Nostalgia<kbd>⌘Q</kbd>");
  });

  it("offers the sides only where the mode has them, and the admins' bar to those with a role", () => {
    vi.stubGlobal("document", { fullscreenEnabled: true, addEventListener: nothing, removeEventListener: nothing });
    const menu = (state: HudState) => {
      const link = {
        store: new Store(state),
        portraits: async () => null,
        say: nothing,
        command: nothing,
        board: nothing,
        show: nothing,
      };
      return renderToStaticMarkup(createElement(GameMenu, { ...props, link }));
    };
    expect(menu(previewArena("play", 0))).not.toMatch(/Change side|Join a team/);
    expect(menu(previewArena("play", 0))).not.toContain("Admin menu");
    expect(menu(withAdminPreview(previewArena("play", 0)))).toContain("Admin menu<kbd>~</kbd>");
    expect(menu(previewTeam("play", 0))).toContain("Change side<small>You&#x27;re on blue");
    expect(menu(previewTeam("watch", 0))).toContain("Join a team<small>You&#x27;re watching");
  });
});
