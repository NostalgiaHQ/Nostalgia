"use client";

// Full screen and the mouse as a game's page shows them, whatever the game: the shortcut and its label, and hooks that
// follow whether the page is full screen and whether the game has the mouse.
import { useSyncExternalStore } from "react";

type Keys = Pick<KeyboardEvent, "code" | "altKey" | "ctrlKey" | "metaKey" | "shiftKey">;

/** Alt+Enter (Option+Return on a Mac), with no other modifier. */
export const isFullscreenShortcut = (e: Keys): boolean =>
  (e.code === "Enter" || e.code === "NumpadEnter") && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey;

/** The shortcut as the keyboard labels it. */
export const fullscreenShortcutLabel = (mac: boolean): string => (mac ? "⌥ Return" : "Alt+Enter");

const isMac = () =>
  /mac/i.test(
    (navigator as Navigator & { userAgentData?: { platform: string } }).userAgentData?.platform ?? navigator.platform,
  );

/** The shortcut as this computer's keyboard labels it. */
export const fullscreenKeys = (): string => fullscreenShortcutLabel(isMac());

export const onFullscreenChange = (changed: () => void) => {
  document.addEventListener("fullscreenchange", changed);
  return () => document.removeEventListener("fullscreenchange", changed);
};

const onPointerLockChange = (changed: () => void) => {
  document.addEventListener("pointerlockchange", changed);
  return () => document.removeEventListener("pointerlockchange", changed);
};

/** Whether the page is full screen now. */
export const useIsFullscreen = (): boolean =>
  useSyncExternalStore(
    onFullscreenChange,
    () => document.fullscreenElement !== null,
    () => false,
  );

/** Whether the game has the mouse now. */
export const useMouseTaken = (): boolean =>
  useSyncExternalStore(
    onPointerLockChange,
    () => document.pointerLockElement !== null,
    () => false,
  );
