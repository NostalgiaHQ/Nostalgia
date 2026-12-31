"use client";

// The keys the HUD has itself, heard on the window before the game hears them (lib/et/input.ts): the chat box and all that
// is typed in it, F1 and F2 for a question, and comma and full stop for how much the round map shows.
import { useEffect } from "react";
import type { Hud } from "@/lib/et/hud/link";
import type { Audience } from "@/lib/et/hud/view";
import type { ChatBox } from "../../game/overlay/useChatBox";
import { PAGE_KEYS } from "@/lib/et/keys";
import { menuKey, nameAt } from "@/lib/et/menus/keys";

const KINDS = ["keydown", "keypress", "keyup"] as const;
const ANSWERS: Readonly<Record<string, boolean>> = { [PAGE_KEYS.yes]: true, [PAGE_KEYS.no]: false };
const ZOOMS: Readonly<Record<string, boolean>> = { [nameAt(PAGE_KEYS.nearer)]: true, [nameAt(PAGE_KEYS.wider)]: false };

type Box = Pick<ChatBox<Audience>, "onKey" | "open">;
/** Whom a key opens the chat box for. */
type Hearer = (code: string) => Audience | null;

/** Hears a key: what the HUD takes nobody after it hears. */
export function hudKeys(hud: Hud, { onKey, open }: Box, hearer: Hearer): (event: KeyboardEvent) => void {
  /** Whether the key is the HUD's. */
  const press = (event: KeyboardEvent): boolean => {
    const key = menuKey(event);
    if (key === null) return false;
    if (Object.hasOwn(ANSWERS, key)) {
      if (!event.repeat) hud.answer(ANSWERS[key]!);
      return true;
    }
    if (Object.hasOwn(ZOOMS, key)) {
      hud.zoom(ZOOMS[key]!);
      return true;
    }
    const to = hearer(event.code);
    if (to && !event.repeat) open(to);
    return to !== null;
  };
  return (event) => {
    // A menu beside the fight has taken it.
    if (event.defaultPrevented || onKey(event) || event.type !== "keydown" || !press(event)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
}

/** `on`: no menu has the keyboard. */
export function useHudKeys(hud: Hud, on: boolean, { onKey, open }: Box, hearer: Hearer): void {
  useEffect(() => {
    if (!on) return;
    const listen = hudKeys(hud, { onKey, open }, hearer);
    for (const kind of KINDS) window.addEventListener(kind, listen, { capture: true });
    return () => {
      for (const kind of KINDS) window.removeEventListener(kind, listen, { capture: true });
    };
  }, [hud, on, onKey, open, hearer]);
}
