"use client";

// The frame of a menu of Enemy Territory: it covers the game's picture and draws as large as that allows. A dialog keeps
// the keyboard inside; what is only held open over the fight (the map, the scores) or stands beside it leaves both the
// keyboard and the mouse to the game.
import { type ReactNode, useRef } from "react";
import type { Room } from "@/lib/et/menus/size";
import css from "./Menu.module.scss";
import { useFocusInside } from "./useFocusInside";
import { useMenuSize } from "./useMenuSize";

interface Props {
  /** What a screen reader calls it. */
  label: string;
  /** How the game's picture steps back: a dark one for a dialog, a light one, or only its corners. */
  veil?: "dark" | "light" | "corners" | "none";
  /** Has the keyboard and the mouse. "still": opens by itself, so a key one was just pressing must not press a button of it. */
  dialog?: boolean | "still";
  /** The game under it hears the clicks beside its buttons. */
  through?: boolean;
  className?: string;
  children: ReactNode | ((room: Room) => ReactNode);
}

export function Menu({ label, veil = "dark", dialog = false, through = false, className = "", children }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLElement>(null);
  const room = useMenuSize(root);
  useFocusInside(page, dialog !== false, dialog === "still");
  return (
    <div ref={root} className={css.menu} data-through={through || undefined}>
      {veil !== "none" && <div className={css.veil} data-veil={veil} />}
      <section
        ref={page}
        className={`${css.page} ${className}`}
        aria-label={label}
        {...(dialog ? { role: "dialog", "aria-modal": true, tabIndex: -1 } : {})}
      >
        {typeof children === "function" ? children(room) : children}
      </section>
    </div>
  );
}
