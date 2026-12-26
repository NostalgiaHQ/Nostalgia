import { describe, expect, it } from "vitest";
import { cornerChips } from "./CornerButtons";

describe("the corner buttons", () => {
  const at = { fullscreen: false, canFullscreen: true, menu: true };

  it("shows Menu and Full screen while the game is in a window", () => {
    expect(cornerChips(at)).toEqual({ menu: true, fullscreen: true });
  });

  it("shows neither while the page is full screen", () => {
    expect(cornerChips({ ...at, fullscreen: true })).toEqual({ menu: false, fullscreen: false });
  });

  it("keeps Menu where the browser can't go full screen, as on an iPhone", () => {
    expect(cornerChips({ ...at, canFullscreen: false })).toEqual({ menu: true, fullscreen: false });
  });

  it("shows only Full screen while there's no menu to open, as while the map loads", () => {
    expect(cornerChips({ ...at, menu: false })).toEqual({ menu: false, fullscreen: true });
  });
});
