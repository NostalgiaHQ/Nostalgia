import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { defaultSetup, withProfile } from "@/lib/game/setup/setup";
import { GraphicsSettings } from "./GraphicsSettings";

const LABEL = 'aria-label="Turbo FPS (worse graphics)"';
const display = (props: Partial<Parameters<typeof GraphicsSettings>[0]>) =>
  renderToStaticMarkup(
    createElement(GraphicsSettings, { mod: "dod", setup: defaultSetup("Ace"), onChange: () => {}, ...props }),
  );
/** The switch's own tag, which says whether it is on. */
const turbo = (html: string) => html.match(new RegExp(`<[^>]*${LABEL.replace(/[()]/g, "\\$&")}[^>]*>`))?.[0] ?? "";

describe("the Turbo FPS switch", () => {
  beforeAll(() => vi.stubGlobal("window", { innerWidth: 1280, innerHeight: 800, devicePixelRatio: 2 }));
  afterAll(() => vi.unstubAllGlobals());

  it("is with the display settings in Day of Defeat, off to start with and on in Performance", () => {
    expect(turbo(display({}))).toContain('aria-checked="false"');
    expect(turbo(display({ setup: withProfile(defaultSetup("Ace"), "performance") }))).toContain('aria-checked="true"');
  });

  it("isn't there in the other games, which don't use it", () => {
    expect(display({ mod: "cstrike" })).not.toContain("Turbo FPS");
    expect(display({ mod: "valve" })).not.toContain("Turbo FPS");
  });

  it("says whose it is where a profile's settings are for every game", () => {
    expect(display({ mod: "cstrike", every: true })).toContain("In Day of Defeat: ");
    expect(display({})).not.toContain("In Day of Defeat: ");
  });
});
