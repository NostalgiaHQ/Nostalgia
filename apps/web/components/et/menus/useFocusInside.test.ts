import { afterEach, describe, expect, it, vi } from "vitest";
import type { Hud } from "@/lib/et/hud/link";
import type { Audience } from "@/lib/et/hud/view";
import { hudKeys } from "../hud/useHudKeys";
import { tabRound } from "./useFocusInside";

/** A thing the focus can be on, as much of an element as the listeners ask for. */
function stop(name: string, focus: (el: HTMLElement) => void, own = false): HTMLElement {
  const el = {
    name,
    tabIndex: 0,
    hasAttribute: (attribute: string) => own && attribute === "data-own-tab",
    getClientRects: () => [{}],
    focus: () => focus(el as unknown as HTMLElement),
  };
  return el as unknown as HTMLElement;
}

/** The end of a match: a menu that keeps the focus inside, and the chat box as its last stop. */
function endScreen() {
  const page = { activeElement: null as HTMLElement | null };
  vi.stubGlobal("document", page);
  const focus = (el: HTMLElement) => void (page.activeElement = el);
  const stops = [stop("sort", focus), stop("ready", focus), stop("line", focus, true)] as const;
  const menu = { querySelectorAll: () => stops, contains: (el: HTMLElement) => stops.includes(el) };
  let audience: Audience = "all";
  const window = new EventTarget();
  // In their order on the page: the menu's listener is there first.
  window.addEventListener("keydown", tabRound(menu as unknown as HTMLElement) as EventListener);
  const box = {
    open: () => {},
    // The open chat box, in short: Tab changes who hears the line (useChatBox.ts).
    onKey: (event: KeyboardEvent) => {
      if (page.activeElement !== stops[2]) return false;
      if (event.key === "Tab") audience = audience === "all" ? "side" : "all";
      event.preventDefault();
      return true;
    },
  };
  window.addEventListener("keydown", hudKeys({} as Hud, box, () => null) as EventListener);
  return {
    focus,
    stops,
    at: () => page.activeElement,
    hears: () => audience,
    tab: (shiftKey = false) =>
      window.dispatchEvent(
        Object.assign(new Event("keydown", { cancelable: true }), { key: "Tab", code: "Tab", shiftKey }),
      ),
  };
}

afterEach(() => void vi.unstubAllGlobals());

describe("Tab in a menu", () => {
  it("goes round from the last stop to the first, and back", () => {
    const { focus, stops, at, tab } = endScreen();
    focus(stops[0]);
    tab(true);
    expect(at()).toBe(stops[2]);
    focus(stops[1]);
    // Between the two ends the browser moves it.
    expect(tab()).toBe(true);
    expect(at()).toBe(stops[1]);
  });

  it("belongs to the chat box while one types in it: it changes who hears the line", () => {
    const { focus, stops, at, hears, tab } = endScreen();
    focus(stops[2]);
    tab();
    expect([hears(), at()]).toEqual(["side", stops[2]]);
    tab();
    expect(hears()).toBe("all");
  });
});
