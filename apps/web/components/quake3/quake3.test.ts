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
import { LicenceText, LicenceWindow } from "./LicenceWindow";
import { busyWords } from "./OwnFileCard";
import { megabytes, speedAt, stepState, timeLeft, waited } from "./progress";
import { sizeNote } from "./SetupRows";

describe("the loading card", () => {
  it("says how much has come", () => {
    expect(megabytes(46_853_694)).toBe("46.9");
    expect(megabytes(479_493_658)).toBe("479");
  });

  it("measures the speed over half a second or more, and starts over with a new download", () => {
    const start = speedAt(null, 0, 0);
    expect(speedAt(start, 1_000_000, 100)).toBe(start);
    const first = speedAt(start, 5_000_000, 1000);
    expect(first.perSecond).toBe(5_000_000);
    const slower = speedAt(first, 6_000_000, 2000);
    expect(slower.perSecond).toBeCloseTo(3_800_000);
    expect(speedAt(slower, 0, 3000).perSecond).toBe(0);
  });

  it("says how long is left only once it knows the speed", () => {
    expect(timeLeft(1000, 0)).toBe("");
    expect(timeLeft(20_000_000, 5_000_000)).toBe("about 4 s left");
    expect(timeLeft(1, 5_000_000)).toBe("about 1 s left");
    expect(timeLeft(600_000_000, 1_000_000)).toBe("about 10 min left");
  });

  it("marks the steps before now as done", () => {
    expect((["engine", "files", "map", "join"] as const).map((step) => stepState(step, "map"))).toEqual([
      "done",
      "done",
      "now",
      "next",
    ]);
  });

  it("never goes back as the join goes on, with a download or without", () => {
    for (const download of [0, 100]) {
      const files = (received: number) => ({ received, total: 100, download, name: null });
      const seen = [
        waited({ step: "engine", files: files(0) }),
        waited({ step: "files", files: files(50) }),
        waited({ step: "files", files: files(100) }),
        waited({ step: "map", files: files(100) }),
        waited({ step: "join", files: files(100) }),
      ];
      expect(seen).toEqual(seen.toSorted((a, b) => a - b));
    }
  });
});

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

describe("the licence of the game files", () => {
  const licence = { title: "AGREEMENT", text: "1. Grant.\n\n2. Prohibitions:\n\na. rent;\n\n\n8. General." };

  it("shows every paragraph of it, in order", () => {
    expect(renderToStaticMarkup(createElement(LicenceText, licence))).toBe(
      "<h3>AGREEMENT</h3><p>1. Grant.</p><p>2. Prohibitions:</p><p>a. rent;</p><p>\n8. General.</p>",
    );
  });

  it("can be read with the keyboard and closed", () => {
    const html = renderToStaticMarkup(createElement(LicenceWindow, { licence, onClose: () => {} }));
    expect(html).toMatch(/tabindex="0" role="region" aria-label="Licence"><h3>AGREEMENT/);
    expect(html).toContain(">Close</button>");
  });
});
