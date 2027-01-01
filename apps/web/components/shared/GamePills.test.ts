import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isFpsPress } from "@/lib/shared/keys";
import { GamePills } from "./GamePills";

describe("the frames and the ping over a game", () => {
  afterEach(() => vi.unstubAllGlobals());
  const pill = (fps: number | null) => {
    vi.stubGlobal("document", { fullscreenEnabled: false });
    const props = { fps, ping: 24, hidden: false, ours: true, corner: false, taken: true, hint: false, onMenu() {} };
    return renderToStaticMarkup(createElement(GamePills, props)).replace(/<[^>]*>/g, "");
  };

  it("are both there, or the ping alone with the FPS counter off", () => {
    expect(pill(60)).toBe("60 fps24 ms");
    expect(pill(0)).toBe("0 fps24 ms");
    expect(pill(null)).toBe("24 ms");
  });
});

it("F8 is the FPS counter's key, by itself", () => {
  const press = (code: string, more = {}) =>
    isFpsPress({ code, ctrlKey: false, metaKey: false, altKey: false, ...more });
  expect(press("F8")).toBe(true);
  expect(press("KeyF")).toBe(false);
  for (const held of ["ctrlKey", "metaKey", "altKey"]) expect(press("F8", { [held]: true })).toBe(false);
});
