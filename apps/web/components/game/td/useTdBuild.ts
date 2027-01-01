"use client";

// Building in Tower Defence, as the game overlay runs it: which turret is picked, which square is looked at or pointed at,
// and the mouse while the tablet is in hand. The mouse stays the game's the whole time (pointer lock), so on the map from
// above we move a pointer of our own, and the game sees none of it.
import { type Cell, TURRET_KINDS, type TurretKind } from "@nostalgia/protocol/towerDefence";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import type { MatchLink } from "@/lib/game/match/attach";
import { playing } from "@/lib/game/match/state";
import { useMatch } from "@/lib/game/match/useMatch";
import { lookedAt, turretOn } from "@/lib/game/td/build";
import { tdMouse, type TdKeys, type TdStep, tdWheel } from "@/lib/game/td/keys";

/** The map from above, as the pointer asks it. */
export type BoardHandle = { cellAt(x: number, y: number): Cell | null };

export type TdBuild = {
  tool: boolean;
  screen: boolean;
  building: boolean;
  pick: TurretKind;
  /** The square looked at, or pointed at on the map. */
  target: Cell | null;
  /** What a key is routed with, asked as it is pressed. */
  keys(): TdKeys | null;
  step(step: TdStep): void;
  board: RefObject<BoardHandle | null>;
  pointer: RefObject<HTMLDivElement | null>;
  /** The mouse without the game holding it: the map's own events. */
  point(cell: Cell | null): void;
  press(): void;
};

const same = (a: Cell | null, b: Cell | null) => a?.[0] === b?.[0] && a?.[1] === b?.[1];

export function useTdBuild(link: MatchLink, me: number | null, busy: boolean): TdBuild {
  const { store, view } = link;
  const tool = useMatch(store, (s) => s.td?.me.tool === true);
  const building = useMatch(store, (s) => s.td?.phase === "build" && playing(s, me));
  const [pick, setPick] = useState(0);
  const [screen, setScreen] = useState(false);
  const [target, setTarget] = useState<Cell | null>(null);
  const board = useRef<BoardHandle>(null);
  const pointer = useRef<HTMLDivElement>(null);
  const now = useRef({ tool, building, pick, screen, target, busy });
  now.current = { tool, building, pick, screen, target, busy };

  // The tablet put away, by us or by a wave, takes the map with it.
  useEffect(() => {
    if (!tool) setScreen(false);
  }, [tool]);

  const aim = useCallback((cell: Cell | null) => setTarget((was) => (same(was, cell) ? was : cell)), []);

  // The square looked at, as the camera moves.
  useEffect(() => {
    if (!tool || screen || !view) return;
    let frame = 0;
    const look = () => {
      frame = requestAnimationFrame(look);
      const { td } = store.get();
      if (td) aim(lookedAt(td, view.read()));
    };
    look();
    return () => cancelAnimationFrame(frame);
  }, [tool, screen, view, store, aim]);

  const keys = useCallback((): TdKeys | null => {
    const { td } = store.get();
    if (!td) return null;
    const { tool, building, pick, screen, target } = now.current;
    return {
      tool,
      stuck: td.me.stuck,
      building,
      kinds: td.rules.turrets,
      pick,
      screen,
      target,
      turret: target ? turretOn(td, target) : undefined,
    };
  }, [store]);

  const step = useCallback(({ pick, screen }: TdStep) => {
    if (pick !== undefined) setPick(pick);
    if (screen !== undefined) setScreen(screen);
  }, []);

  const act = useCallback(
    (next: TdStep | null) => {
      if (!next) return false;
      step(next);
      next.commands?.forEach((command) => link.command(command));
      return true;
    },
    [link, step],
  );

  const press = useCallback(() => {
    const ask = keys();
    if (ask) act(tdMouse(0, ask));
  }, [keys, act]);

  // While the game holds the mouse: its buttons and wheel are the tablet's, and on the map its moves are our pointer's.
  const spot = useRef({ x: 0, y: 0 });
  useEffect(() => {
    if (!tool) return;
    const ours = () => document.pointerLockElement !== null && !now.current.busy;
    const stop = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const move = () => {
      const { x, y } = spot.current;
      if (pointer.current) pointer.current.style.transform = `translate(${x}px, ${y}px)`;
      aim(board.current?.cellAt(x, y) ?? null);
      const over = document.elementFromPoint(x, y)?.closest("button");
      for (const button of document.querySelectorAll("[data-td-button]"))
        button.toggleAttribute("data-hover", button === over);
    };
    const onMove = (e: MouseEvent) => {
      if (!now.current.screen || !ours()) return;
      stop(e);
      if (e.type !== "mousemove") return;
      spot.current = {
        x: Math.min(innerWidth - 1, Math.max(0, spot.current.x + e.movementX)),
        y: Math.min(innerHeight - 1, Math.max(0, spot.current.y + e.movementY)),
      };
      move();
    };
    const onButton = (e: MouseEvent) => {
      if (!ours()) return;
      const ask = keys();
      const next = ask && tdMouse(e.button, ask);
      if (!next && e.button !== 0) return;
      // A button let go goes on to the game, which may have seen it pressed before the tablet was in hand.
      if (e.type === "mouseup" || e.type === "pointerup") return;
      stop(e);
      if (e.type !== "mousedown") return;
      const over = now.current.screen
        ? document.elementFromPoint(spot.current.x, spot.current.y)?.closest("button")
        : null;
      if (over && e.button === 0) over.click();
      else act(next);
    };
    const onWheel = (e: WheelEvent) => {
      const ask = ours() ? keys() : null;
      if (ask && act(tdWheel(e.deltaY, ask))) stop(e);
    };
    if (screen) {
      // The pointer starts in the middle of the map.
      spot.current = { x: innerWidth * 0.4, y: innerHeight / 2 };
      requestAnimationFrame(move);
    }
    const options = { capture: true, passive: false } as const;
    for (const type of ["mousemove", "pointermove"] as const) addEventListener(type, onMove, options);
    for (const type of ["mousedown", "pointerdown", "mouseup", "pointerup"] as const)
      addEventListener(type, onButton, options);
    addEventListener("wheel", onWheel, options);
    return () => {
      for (const type of ["mousemove", "pointermove"] as const) removeEventListener(type, onMove, options);
      for (const type of ["mousedown", "pointerdown", "mouseup", "pointerup"] as const)
        removeEventListener(type, onButton, options);
      removeEventListener("wheel", onWheel, options);
    };
  }, [tool, screen, keys, act, aim]);

  return {
    tool,
    screen,
    building,
    pick: TURRET_KINDS[pick]!,
    target,
    keys,
    step,
    board,
    pointer,
    point: aim,
    press,
  };
}
