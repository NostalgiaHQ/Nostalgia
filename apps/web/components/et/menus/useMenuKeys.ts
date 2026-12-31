"use client";

// The keys of a menu. `onKey` says whether the key is the menu's: then nothing else gets it, neither the HUD nor the page
// nor the game (lib/et/input.ts). The menu that opened last hears it first. What somebody types into a field stays there,
// and with a window of the page's open (the Esc menu, a `<dialog>`, or the admins' bar) every key is that one's.
import { useEffect, useRef } from "react";
import { menuKey } from "@/lib/et/menus/keys";

export type OnMenuKey = (key: string, event: KeyboardEvent) => boolean;

const isField = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (target.isContentEditable || /^(?:input|textarea|select)$/i.test(target.tagName));

/** A window of the page's is over the menus. */
export const windowOpen = (): boolean => document.querySelector("dialog[open], [data-admin-bar]") !== null;

/** The open menus, the last one on top. */
const open: { readonly current: OnMenuKey }[] = [];
function listen(event: KeyboardEvent): void {
  const key =
    open.length === 0 || event.defaultPrevented || event.isComposing || isField(event.target) || windowOpen()
      ? null
      : menuKey(event);
  if (key === null || !open.toReversed().some((menu) => menu.current(key, event))) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}
// Listeners of one kind hear a key in the order they were added. The HUD, the page and the game add theirs when a match
// starts, and a menu opens later: so this one is there from the start.
if (typeof window !== "undefined") window.addEventListener("keydown", listen, { capture: true });

export function useMenuKeys(onKey: OnMenuKey): void {
  const heard = useRef(onKey);
  heard.current = onKey;
  useEffect(() => {
    open.push(heard);
    return () => {
      open.splice(open.indexOf(heard), 1);
    };
  }, []);
}
