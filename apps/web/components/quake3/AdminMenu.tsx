"use client";

// The admins' command bar over Quake III Arena: Counter-Strike's own (design/admin-menu.html, option C), with this game's
// commands. ~ opens it for an admin, F2 for anyone, who without a role types an invite code there. The game's console
// has no key on this page (lib/quake3/input.ts).
import { type RefObject, useEffect, useRef } from "react";
import { isConsoleKey } from "@/lib/shared/keys";
import { quakeBar } from "@/lib/quake3/hud/admin";
import type { HudLink } from "@/lib/quake3/hud/link";
import { isTeamGame } from "@/lib/quake3/hud/servertext";
import { useStore } from "@/lib/shared/useStore";
import { CommandBar } from "../game/overlay/CommandBar";
import { useCommandBar } from "../game/overlay/useCommandBar";
import { useHudSize } from "../game/overlay/useHudSize";
import { ShieldIcon } from "../Icons";
import css from "./AdminMenu.module.scss";

type Props = {
  link: HudLink;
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

export function AdminMenu({ link, paused, ask, typing, onOpen, onResume }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const { store } = link;
  const role = useStore(store, (s) => s.admin.role);
  const now = useRef({ paused, role });
  now.current = { paused, role };
  const { bar, step, open, onKey } = useCommandBar({
    role,
    view: () => quakeBar(store.get()),
    command: link.command,
    adminAsk: ask,
    onOpen() {
      onOpen(true);
      // For what each player has scored.
      if (store.get().admin.role !== "none") link.command("score");
    },
    onResume() {
      onOpen(false);
      if (!now.current.paused) onResume();
    },
  });
  useHudSize(root);

  // On the window before the HUD's keys and the engine's: it is registered once, as the game appears.
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (now.current.paused) return;
      const code = isConsoleKey(e.code, e.key) ? "Backquote" : e.code;
      if (onKey(e, code) || typing.current || e.type !== "keydown") return;
      const asks =
        code === "Backquote"
          ? now.current.role !== "none"
          : // While a vote is on, F2 is the game's own "no".
            code === "F2" && store.get().vote === null && !e.ctrlKey && !e.metaKey && !e.altKey;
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
  }, [store, typing, onKey, open]);

  useEffect(() => {
    if (paused && bar.open) step({ bar: { ...bar, open: false }, take: true });
  }, [paused, bar, step]);
  // A new map takes the bar away with the game.
  const gone = useRef(onOpen);
  gone.current = onOpen;
  useEffect(() => () => gone.current(false), []);

  return (
    <div ref={root} className={css.layer}>
      {bar.open && !paused && <Open link={link} bar={bar} onStep={step} />}
    </div>
  );
}

type OpenProps = Pick<Parameters<typeof CommandBar>[0], "bar" | "onStep"> & { link: HudLink };
function Open({ link, ...rest }: OpenProps) {
  const { store } = link;
  // One by one: the rest of the match changes with every snapshot.
  const admin = useStore(store, (s) => s.admin);
  const players = useStore(store, (s) => s.players);
  const rows = useStore(store, (s) => s.rows);
  const rules = useStore(store, (s) => s.rules);
  const self = useStore(store, (s) => s.self);
  return (
    <div className={css.bar} data-teams={isTeamGame(rules) || undefined}>
      <CommandBar view={quakeBar({ admin, players, rows, rules, self })} {...rest} />
    </div>
  );
}

/** The Esc menu's line for it, for those with a role. */
export function AdminRow({ link, onOpen }: { link: HudLink; onOpen: () => void }) {
  const role = useStore(link.store, (s) => s.admin.role);
  if (role === "none") return null;
  return (
    <button type="button" onClick={onOpen}>
      <ShieldIcon />
      Admin menu<kbd>~</kbd>
    </button>
  );
}
