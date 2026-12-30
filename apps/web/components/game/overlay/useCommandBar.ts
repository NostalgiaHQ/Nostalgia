"use client";

// The admin command bar's life over a running game, whichever game it is: F2 (or ~ for admins) and the Esc menu's tile
// open it, it has the keyboard while open, and its lists keep up with the server's players (lib/shared/adminBar).
import { useCallback, useEffect, useRef, useState } from "react";
import { LIST_COMMAND, type Role } from "@nostalgia/protocol/admins";
import { type Bar, barKey, type BarStep, type BarView, CLOSED_BAR, openBar } from "@/lib/shared/adminBar";

/** How often the open admin bar asks for its lists again, for players who come and go. */
const LIST_EVERY_MS = 4000;
/** How long after an action the bar asks again, for the change it made (a bot more, a player moved). */
const LIST_AFTER_MS = 600;

export type BarCalls = {
  /** Counts the Esc menu's Admin menu presses: each one opens the bar. */
  adminAsk: number;
  /** The bar opened: the caller's other screens make room. */
  onOpen: () => void;
  /** The bar closed: the game gets the keyboard and the mouse back. */
  onResume: () => void;
};

type Options = BarCalls & {
  /** The player's own role, as last drawn. */
  role: Role;
  /** What the bar shows, as it is now. */
  view: () => BarView;
  /** Sends a command to the server. */
  command: (text: string) => void;
};

export function useCommandBar({ role, view, command, adminAsk, onOpen, onResume }: Options) {
  const [bar, setBar] = useState<Bar>(CLOSED_BAR);
  // The bar as the key handler last left it, ahead of the next render.
  const barRef = useRef(bar);
  const calls = useRef({ onOpen, onResume, view, command });
  calls.current = { onOpen, onResume, view, command };

  const step = useCallback((next: BarStep) => {
    const was = barRef.current;
    barRef.current = next.bar;
    setBar(next.bar);
    if (next.commands?.length) {
      for (const one of next.commands) calls.current.command(one);
      if (next.bar.open) setTimeout(() => calls.current.command(LIST_COMMAND), LIST_AFTER_MS);
    }
    if (was.open && !next.bar.open) calls.current.onResume();
  }, []);

  const open = useCallback(() => {
    const now = calls.current.view().role;
    step({ bar: openBar(barRef.current, now), take: true });
    calls.current.onOpen();
    if (now !== "none") calls.current.command(LIST_COMMAND);
  }, [step]);

  /** A key event while the bar is open is the bar's; false when it is closed. `code` is the key as routeKey has it. */
  const onKey = useCallback(
    (e: KeyboardEvent, code: string): boolean => {
      if (!barRef.current.open) return false;
      // Key ups go on to the game, so a key held as the bar opened is let go.
      if (e.type === "keyup") return true;
      e.stopImmediatePropagation();
      if (e.type !== "keydown") return true;
      const box = e.target instanceof HTMLInputElement ? e.target : null;
      const next = barKey(
        barRef.current,
        { code, key: e.key, shift: e.shiftKey, caretAtEnd: !box || box.selectionEnd === box.value.length },
        calls.current.view(),
      );
      // Keys the bar doesn't take type in its box.
      if (next.take) e.preventDefault();
      // A key held down acts once: one kick, one level.
      const acts =
        next.commands !== undefined || !next.bar.open || next.bar.stack.length !== barRef.current.stack.length;
      if (!(e.repeat && acts)) step(next);
      return true;
    },
    [step],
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
    const again = setInterval(() => calls.current.command(LIST_COMMAND), LIST_EVERY_MS);
    return () => clearInterval(again);
  }, [bar.open, role]);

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
