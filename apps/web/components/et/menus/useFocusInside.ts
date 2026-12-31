"use client";

// Keeps the keyboard in an open menu: the focus comes in as it opens, Tab goes round inside it, and it goes back to where
// it was when the menu shuts. A field with `data-own-tab` has Tab for itself: the chat box changes with it who hears one.
import { type RefObject, useEffect } from "react";
import { windowOpen } from "./useMenuKeys";

const STOPS = "a[href], button, input, select, textarea, [tabindex]";
const stopsIn = (el: HTMLElement): HTMLElement[] =>
  [...el.querySelectorAll<HTMLElement>(STOPS)].filter(
    (stop) => stop.tabIndex >= 0 && !stop.hasAttribute("disabled") && stop.getClientRects().length > 0,
  );

/** What the focus goes to: what is chosen in the first row of choices, or else the first thing to press. */
export function focusChoice(el: HTMLElement): void {
  const stop = el.querySelector<HTMLElement>("[role='group'] [tabindex='0']") ?? stopsIn(el)[0] ?? el;
  stop.focus({ preventScroll: true });
}

/** The button this key is drawn on. */
export function focusKey(root: HTMLElement, key: string): void {
  const buttons = [...root.querySelectorAll<HTMLElement>("button")];
  buttons.find((button) => button.querySelector("kbd")?.textContent === key)?.focus();
}

/** Tab goes from the last stop in `el` to its first one, and back with Shift. */
export function tabRound(el: HTMLElement): (event: KeyboardEvent) => void {
  return (event) => {
    const at = document.activeElement;
    if (event.key !== "Tab" || event.defaultPrevented || at?.hasAttribute("data-own-tab")) return;
    const stops = stopsIn(el);
    const [first, last] = [stops[0], stops.at(-1)];
    if (!first || !last) return event.preventDefault();
    const out = !el.contains(at) || at === el;
    if (event.shiftKey ? out || at === first : out || at === last) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  };
}

/** `on`: false for a list beside the fight, which leaves the keyboard to the game. `still`: no button has the focus at first. */
export function useFocusInside(root: RefObject<HTMLElement | null>, on: boolean, still = false): void {
  useEffect(() => {
    const el = root.current;
    if (!el || !on) return;
    const before = document.activeElement;
    if (still) el.focus({ preventScroll: true });
    else if (!el.contains(before)) focusChoice(el);
    const go = tabRound(el);
    const round = (event: KeyboardEvent) => {
      if (!windowOpen()) go(event);
    };
    window.addEventListener("keydown", round, { capture: true });
    return () => {
      window.removeEventListener("keydown", round, { capture: true });
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, [root, on, still]);
}
