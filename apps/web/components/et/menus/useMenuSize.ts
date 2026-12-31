"use client";

// Follows the size of the game's picture: sets how large the menu draws on its root, and says which layout has room
// (lib/et/menus/size.ts). Only another layout renders React again.
import { type RefObject, useLayoutEffect, useState } from "react";
import { menuSize, type Room } from "@/lib/et/menus/size";

export function useMenuSize(root: RefObject<HTMLElement | null>): Room {
  const [room, setRoom] = useState<Room>("wide");
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const apply = () => {
      const [width, height] = [el.clientWidth, el.clientHeight];
      const size = menuSize({ width, height });
      el.style.setProperty("--menu-zoom", String(size.zoom));
      // The room in the menus' own pixels, for a map that must fit both ways.
      el.style.setProperty("--page-width", `${Math.round(width / size.zoom)}px`);
      el.style.setProperty("--page-height", `${Math.round(height / size.zoom)}px`);
      el.dataset.room = size.room;
      setRoom(size.room);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => observer.disconnect();
  }, [root]);
  return room;
}
