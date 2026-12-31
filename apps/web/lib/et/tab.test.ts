import { describe, expect, it, vi } from "vitest";
import { hasMouse, watchTab } from "./tab";

describe("the browser's tab", () => {
  it("tells the game when nobody sees it, and when it goes", () => {
    const document = Object.assign(new EventTarget(), { hidden: false });
    const page = Object.assign(new EventTarget(), { document });
    const tab = { away: vi.fn(), close: vi.fn() };
    const stop = watchTab(page, tab);
    const see = (hidden: boolean) => {
      document.hidden = hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    };
    see(true);
    see(false);
    expect(tab.away.mock.calls).toEqual([[true], [false]]);
    page.dispatchEvent(new Event("pagehide"));
    expect(tab.close).toHaveBeenCalledTimes(1);
    stop();
    see(true);
    page.dispatchEvent(new Event("pagehide"));
    expect(tab.away).toHaveBeenCalledTimes(2);
    expect(tab.close).toHaveBeenCalledTimes(1);
  });
});

describe("a device's mouse", () => {
  it("is asked of the browser: something that points finely and hovers", () => {
    const asked: string[] = [];
    const device = (matches: boolean) => ({
      matchMedia: (query: string) => {
        asked.push(query);
        return { matches } as MediaQueryList;
      },
    });
    expect(hasMouse(device(true))).toBe(true);
    expect(hasMouse(device(false))).toBe(false);
    expect(asked[0]).toContain("any-pointer: fine");
  });
});
