"use client";

// A key as it is on the keyboard, in the HUD and in the menus, and the keys the HUD names (lib/et/keys.ts has what they
// do).
import type { ReactNode } from "react";
import { keyName } from "@/lib/et/keyNames";
import { keyFor, PAGE_KEYS } from "@/lib/et/keys";
import css from "./Key.module.scss";
import { SignIcon } from "./Signs";
import { useLayout } from "./useLayout";

interface Look {
  /** To be pressed now, or the one that opened what is open. */
  filled?: boolean;
  /** It stands on a button with its own words: a screen reader says those alone. */
  mute?: boolean;
}
export interface KeyProps extends Look {
  children: ReactNode;
}
export const Key = ({ filled = false, mute = false, children }: KeyProps) => (
  <kbd className={css.key} data-filled={filled || undefined} aria-hidden={mute || undefined}>
    {children}
  </kbd>
);

export interface KeyAtProps extends Look {
  /** KeyboardEvent.code. */
  at: string;
  /** What it does, on the key beside its name. */
  children?: ReactNode;
}
/** The key at a place of the keyboard, by the name it has in the player's layout. */
export const KeyAt = ({ at, children, ...look }: KeyAtProps) => {
  const name = keyName(at, useLayout());
  return (
    <Key {...look}>
      {name}
      {children}
    </Key>
  );
};

export const USE = keyFor("+activate");
export const JUMP_KEY = keyFor("+moveup");
export const ANSWER_KEYS = { yes: PAGE_KEYS.yes, no: PAGE_KEYS.no } as const;
export const READY_KEYS = { ready: keyFor("ready"), not: keyFor("notready") } as const;

/** What fires. */
export const LeftButton = () => <SignIcon sign="mouse" size={16} label="Left mouse button" />;
