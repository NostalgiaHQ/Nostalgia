"use client";

// The admins' command bar over an id Tech 3 game: Counter-Strike's own (design/admin-menu.html, option C). ~ opens it for
// an admin, F2 for anyone, who without a role types an invite code there.
import { type RefObject, useEffect, useRef } from "react";
import type { Role } from "@nostalgia/protocol/admins";
import type { BarView } from "@/lib/shared/adminBar";
import { isConsoleKey } from "@/lib/shared/keys";
import { useCommandBar } from "../game/overlay/useCommandBar";

/** What the page gives it. */
export type AdminMenuProps = {
  /** The Esc menu is open, which closes the bar. */
  paused: boolean;
  /** Counts the Esc menu's Admin menu presses. */
  ask: number;
  /** The chat box has the keyboard. */
  typing: RefObject<boolean>;
  /** The bar has the keyboard, or gives it back. */
  onOpen: (open: boolean) => void;
  onResume: () => void;
};
/** What the game gives it. */
type Game = {
  role: Role;
  view: () => BarView;
  command: (text: string) => void;
  /** F2 is the game's own now: its "no" to a vote. */
  answers: () => boolean;
  /** An admin opened the bar, or it closed: for what each player has scored. */
  onShow?: (open: boolean) => void;
};

export function useAdminMenu({ paused, ask, typing, onOpen, onResume, ...game }: AdminMenuProps & Game) {
  const now = useRef({ paused, ...game });
  now.current = { paused, ...game };
  const { bar, step, open, onKey } = useCommandBar({
    role: game.role,
    view: game.view,
    command: game.command,
    adminAsk: ask,
    onOpen() {
      onOpen(true);
      if (now.current.view().role !== "none") now.current.onShow?.(true);
    },
    onResume() {
      onOpen(false);
      now.current.onShow?.(false);
      if (!now.current.paused) onResume();
    },
  });

  // On the window before the HUD's keys and the engine's: it is registered once, as the game appears.
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (now.current.paused) return;
      const code = isConsoleKey(e.code, e.key) ? "Backquote" : e.code;
      if (onKey(e, code) || typing.current || e.type !== "keydown") return;
      const asks =
        code === "Backquote"
          ? now.current.role !== "none"
          : code === "F2" && !now.current.answers() && !e.ctrlKey && !e.metaKey && !e.altKey;
      if (!asks) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) open();
    };
    const kinds = ["keydown", "keypress", "keyup"] as const;
    for (const kind of kinds) window.addEventListener(kind, keys, { capture: true });
    return () => {
      for (const kind of kinds) window.removeEventListener(kind, keys, { capture: true });
    };
  }, [typing, onKey, open]);

  useEffect(() => {
    if (paused && bar.open) step({ bar: { ...bar, open: false }, take: true });
  }, [paused, bar, step]);
  // A new map takes the bar away with the game.
  const gone = useRef(onOpen);
  gone.current = onOpen;
  useEffect(() => () => gone.current(false), []);

  return { bar, step, shown: bar.open && !paused };
}
