"use client";

// The admin command bar's life over a running game, whichever game it is: F2 (or ~ for admins) and the Esc menu's tile
// open it, it has the keyboard while open, and its lists keep up with the server's players (lib/game/match/adminBar).
import { useCallback, useEffect, useRef, useState } from "react";
import { LIST_COMMAND } from "@/lib/game/match/admin";
import { type Bar, type BarGame, barKey, type BarStep, barView, CLOSED_BAR, openBar } from "@/lib/game/match/adminBar";
import type { MatchLink } from "@/lib/game/match/attach";
import { useMatch } from "@/lib/game/match/useMatch";

/** How often the open admin bar asks for its lists again, for players who come and go. */
const LIST_EVERY_MS = 4000;
/** How long after an action the bar asks again, for the change it made (a bot more, a player moved). */
const LIST_AFTER_MS = 600;

type Options = {
  link: Pick<MatchLink, "store" | "players" | "command">;
  /** Counts the Esc menu's Admin menu presses: each one opens the bar. */
  adminAsk: number;
  /** What the bar offers on this game; Counter-Strike's by default. */
  game?: BarGame;
  /** The bar opened: the caller's other screens make room. */
  onOpen: () => void;
  /** The bar closed: the game gets the keyboard and the mouse back. */
  onResume: () => void;
};

export function useAdminBar({ link, adminAsk, game, onOpen, onResume }: Options) {
  const { store } = link;
  const role = useMatch(store, (s) => s.admin?.role ?? "none");
  const [bar, setBar] = useState<Bar>(CLOSED_BAR);
  // The bar as the key handler last left it, ahead of the next render.
  const barRef = useRef(bar);
  const calls = useRef({ onOpen, onResume, game });
  calls.current = { onOpen, onResume, game };

  const step = useCallback(
    (next: BarStep) => {
      const was = barRef.current;
      barRef.current = next.bar;
      setBar(next.bar);
      if (next.commands?.length) {
        for (const command of next.commands) link.command(command);
        if (next.bar.open) setTimeout(() => link.command(LIST_COMMAND), LIST_AFTER_MS);
      }
      if (was.open && !next.bar.open) calls.current.onResume();
    },
    [link],
  );

  const open = useCallback(() => {
    const now = store.get().admin?.role ?? "none";
    step({ bar: openBar(barRef.current, now), take: true });
    calls.current.onOpen();
    if (now !== "none") link.command(LIST_COMMAND);
  }, [link, step, store]);

  /** A key event while the bar is open is the bar's; false when it is closed. `code` is the key as routeKey has it. */
  const onKey = useCallback(
    (e: KeyboardEvent, code: string): boolean => {
      if (!barRef.current.open) return false;
      // Key ups go on to the game, so a key held as the bar opened is let go.
      if (e.type === "keyup") return true;
      e.stopImmediatePropagation();
      if (e.type !== "keydown") return true;
      const box = e.target instanceof HTMLInputElement ? e.target : null;
      const s = store.get();
      const next = barKey(
        barRef.current,
        { code, key: e.key, shift: e.shiftKey, caretAtEnd: !box || box.selectionEnd === box.value.length },
        barView(s.admin, link.players?.read() ?? [], s.players, calls.current.game),
      );
      // Keys the bar doesn't take type in its box.
      if (next.take) e.preventDefault();
      // A key held down acts once: one kick, one level.
      const acts =
        next.commands !== undefined || !next.bar.open || next.bar.stack.length !== barRef.current.stack.length;
      if (!(e.repeat && acts)) step(next);
      return true;
    },
    [link, step, store],
  );

  // The Esc menu's Admin menu tile.
  const asked = useRef(adminAsk);
  useEffect(() => {
    if (adminAsk === asked.current) return;
    asked.current = adminAsk;
    open();
  }, [adminAsk, open]);

  // A click on the game, with the mouse free, goes back to it: the bar closes, and the click takes the mouse. (With the
  // mouse taken, clicks are the game's own, and the bar stays.)
  useEffect(() => {
    if (!bar.open) return;
    const onDown = (e: PointerEvent) => {
      if (document.pointerLockElement || (e.target instanceof Element && e.target.closest("[data-admin-bar]"))) return;
      step({ bar: { ...barRef.current, open: false }, take: true });
    };
    window.addEventListener("pointerdown", onDown, { capture: true });
    return () => window.removeEventListener("pointerdown", onDown, { capture: true });
  }, [bar.open, step]);

  // While the bar is open, its lists keep up with players who come and go.
  useEffect(() => {
    if (!bar.open || role === "none") return;
    const again = setInterval(() => link.command(LIST_COMMAND), LIST_EVERY_MS);
    return () => clearInterval(again);
  }, [bar.open, role, link]);

  // A role lost while the bar is open closes it; one gained (an invite code taken) turns the code box into the bar.
  useEffect(() => {
    const now = barRef.current;
    if (!now.open) return;
    const root = now.stack[0]?.kind;
    if (role === "none" && root !== "code") step({ bar: { ...now, open: false }, take: true });
    if (role !== "none" && root === "code") open();
  }, [role, step, open]);

  return { bar, step, open, onKey };
}
