"use client";

// Which signs of the large map have their names beside them, and at which side of the sign each stands. Names are measured
// on a canvas and placed by arithmetic (lib/et/menus/labels.ts): the page lays nothing out for it.
import { type RefObject, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { OnPicture } from "@/lib/et/hud/map";
import type { MapThing } from "@/lib/et/hud/view";
import { type NamePlace, placeNames } from "@/lib/et/menus/labels";
import { measure } from "../hud/measure";

/** The sign of a side and how many come back there, after the name of a starting place. */
const COUNTED = 34;

/** The player's own round arrow (Chart.module.scss), from its middle. */
const ME = 18;
/** How far a sign reaches from its middle. */
export function halfOf(thing: MapThing): number {
  switch (thing.kind) {
    case "goal":
      return thing.main ? 14.5 : 11.5;
    case "start":
      return 13;
    case "friend":
      return 9.5;
    case "foe":
      return 13;
    default:
      return 7;
  }
}
/** One's own fireteam, who carries the papers, and the starting places. What is to do has its name in the list. */
const isNamed = (thing: MapThing): boolean =>
  thing.name !== "" && (thing.kind === "start" || (thing.kind === "friend" && (thing.mate || thing.carries)));

/** `me`: where the player's own arrow is. It moves with every picture, and the names follow when anything else does. */
export function useNamePlaces(
  board: RefObject<HTMLElement | null>,
  shown: readonly { thing: MapThing; at: OnPicture }[],
  me: OnPicture,
): ReadonlyMap<string, NamePlace> {
  const [size, setSize] = useState({ width: 1072, height: 670 });
  const before = useRef<ReadonlyMap<string, NamePlace>>(new Map());
  useLayoutEffect(() => {
    const el = board.current;
    if (!el) return;
    const look = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    look();
    const observer = new ResizeObserver(look);
    observer.observe(el);
    return () => observer.disconnect();
  }, [board]);
  const places = useMemo(
    () =>
      placeNames(
        [
          { key: "me", x: me.left * size.width, y: me.top * size.height, half: ME, name: 0 },
          ...shown.map(({ thing, at }) => ({
            key: thing.key,
            x: at.left * size.width,
            y: at.top * size.height,
            half: halfOf(thing),
            name: isNamed(thing) ? measure(thing.name) : 0,
            ...(thing.kind === "start" ? { more: COUNTED, first: "over" as const, must: true } : {}),
          })),
        ],
        size,
        before.current,
      ),
    [shown, me, size],
  );
  useLayoutEffect(() => {
    before.current = places;
  }, [places]);
  return places;
}
