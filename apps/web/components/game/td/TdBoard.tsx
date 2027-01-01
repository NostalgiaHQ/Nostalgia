"use client";

// The map from above (lib/game/td/board), on a canvas that redraws as things change: the whole screen for building
// (design/tower-defence.html, M1), and small on the tablet's glass (H1).
import type { RadarPicture } from "@nostalgia/protocol/radar";
import type { Cell, TurretKind } from "@nostalgia/protocol/towerDefence";
import { type RefObject, useEffect, useImperativeHandle, useRef } from "react";
import type { ViewSource } from "@/lib/game/engine/view";
import type { MatchStore } from "@/lib/game/match/store";
import { boardBox, drawBoard, squareAt, wayOf } from "@/lib/game/td/board";
import css from "./Td.module.scss";
import type { BoardHandle } from "./useTdBuild";

type Props = {
  store: MatchStore;
  view: ViewSource | undefined;
  picture: RadarPicture | undefined;
  hover: Cell | null;
  pick: TurretKind;
  small?: boolean;
  handle?: RefObject<BoardHandle | null>;
  onPoint?: (cell: Cell | null) => void;
  onPress?: () => void;
};

/** How often it is drawn: creatures glide on the large one; the tablet's is small enough to tick. */
const EVERY = { large: 33, small: 120 } as const;

export function TdBoard({ store, view, picture, hover, pick, small = false, handle, onPoint, onPress }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const look = useRef({ hover, pick });
  look.current = { hover, pick };
  const cellAt = (x: number, y: number) => {
    const { td } = store.get();
    const rect = canvas.current?.getBoundingClientRect();
    return td && rect ? squareAt(boardBox(td), rect.width, rect.height, x - rect.left, y - rect.top) : null;
  };
  useImperativeHandle(handle, () => ({ cellAt }));

  useEffect(() => {
    const el = canvas.current;
    const pen = el?.getContext("2d");
    if (!el || !pen) return;
    let image: HTMLImageElement | null = null;
    if (picture) {
      const loading = new Image();
      loading.onload = () => (image = loading);
      loading.src = picture.src;
    }
    let frame = 0;
    let last = 0;
    let way: { turrets: unknown; plan: unknown; cells: Cell[] } | null = null;
    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      if (time - last < (small ? EVERY.small : EVERY.large)) return;
      last = time;
      const { td } = store.get();
      const [width, height] = [el.clientWidth, el.clientHeight];
      if (!td?.plan || !width) return;
      // The tablet's glass is laid out larger than it shows, so it needs no more dots than its own.
      const dots = small ? 1 : Math.min(2, window.devicePixelRatio || 1);
      const [w, h] = [Math.round(width * dots), Math.round(height * dots)];
      if (el.width !== w) el.width = w;
      if (el.height !== h) el.height = h;
      if (way?.turrets !== td.turrets || way.plan !== td.plan)
        way = { turrets: td.turrets, plan: td.plan, cells: wayOf(td) };
      pen.setTransform(dots, 0, 0, dots, 0, 0);
      pen.clearRect(0, 0, width, height);
      const { hover, pick } = look.current;
      drawBoard(pen, td, width, height, {
        picture: image && picture ? { image, placement: picture } : null,
        way: way.cells,
        me: view?.read() ?? null,
        hover,
        pick,
        now: Date.now(),
        small,
      });
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [store, view, picture, small]);

  return (
    <canvas
      ref={canvas}
      className={small ? css.smallMap : css.map}
      onPointerMove={onPoint && ((e) => onPoint(cellAt(e.clientX, e.clientY)))}
      onPointerLeave={onPoint && (() => onPoint(null))}
      onClick={onPress}
      aria-label={small ? undefined : "The map from above"}
      role={small ? undefined : "img"}
      aria-hidden={small || undefined}
    />
  );
}
