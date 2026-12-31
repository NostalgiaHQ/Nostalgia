"use client";

// Day of Defeat's radar (the owner's picks of 2026-12-31): round with a compass ring, or square, in Counter-Strike's three
// sizes, turning so that what we face is up, over the map from above. Our side's men are dots, and every point of the
// map has its sign: on its spot, or on the rim with a tip towards it when that is too far (lib/game/dod/radar). React
// draws which marks there are; a frame loop reads the game's own positions and moves them by transform alone.
import { type CSSProperties, useEffect, useRef, useState } from "react";
import type { FrontLink } from "@/lib/game/dod/attach";
import type { MapItem } from "@/lib/game/dod/client";
import {
  FRONT_RING,
  fromUs,
  type Offset,
  placeSigns,
  radarTurn,
  type Reach,
  sheetUnder,
  within,
} from "@/lib/game/dod/radar";
import { useStore } from "@/lib/game/match/useMatch";
import { type RadarStyle, radarSizeScale } from "@/lib/game/setup/radarStyle";
import { MapSign, type Sheet } from "./FrontMap";
import css from "./Front.module.scss";

/** Our own mark's width in the HUD's designed pixels, which tells how big one of those is drawn. */
const US = 16;

type Mark = Pick<MapItem, "kind" | "id">;
const keyOf = ({ kind, id }: Mark) => `${kind}-${id}`;

type Props = {
  link: Pick<FrontLink, "map" | "front" | "names">;
  /** The map from above; without one the radar is plain glass. */
  sheet: Sheet | undefined;
  look: RadarStyle;
  /** Game units from the middle to the side, as L sets it. */
  reach: Reach;
};

export function FrontRadar({ link, sheet, look: { size, shape }, reach }: Props) {
  const points = useStore(link.front, (f) => f.points).filter((point) => point.visible);
  const names = link.names();
  const [items, setItems] = useState<readonly Mark[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const us = useRef<SVGSVGElement>(null);
  const picture = useRef<HTMLImageElement>(null);
  const north = useRef<HTMLSpanElement>(null);
  const ticks = useRef<HTMLElement>(null);
  const signs = useRef(new Map<number, HTMLElement>());
  const dots = useRef(new Map<string, HTMLElement>());
  const shown = useRef({ points, sheet, shape, reach });
  shown.current = { points, sheet, shape, reach };

  useEffect(() => {
    const el = root.current;
    const me = us.current;
    if (!el || !me) return;
    let wide = 0;
    let pixel = 1;
    const measure = () => {
      wide = el.clientWidth;
      pixel = me.getBoundingClientRect().width / US || 1;
    };
    measure();
    const resized = new ResizeObserver(measure);
    resized.observe(el);
    let frame = 0;
    let marks = "";
    const move = () => {
      frame = requestAnimationFrame(move);
      if (!wide) return;
      const { points, sheet, shape, reach } = shown.current;
      const view = link.map();
      const side = wide / pixel;
      const lies = sheet?.placement ?? view.picture;
      const at = ({ x, y }: Offset) => `translate(${px((side / 2 + x) * pixel)}, ${px((side / 2 + y) * pixel)})`;

      const now = view.items.map(keyOf).join();
      if (now !== marks) {
        marks = now;
        setItems(view.items.map(({ kind, id }) => ({ kind, id })));
      }
      for (const item of view.items) {
        const dot = dots.current.get(keyOf(item));
        if (!dot) continue;
        const spot = fromUs(lies, view.us, item, side, reach);
        dot.hidden = !within(spot, side, shape);
        dot.style.transform = at(spot);
      }
      const placed = placeSigns(
        points.map((point) => fromUs(lies, view.us, point, side, reach)),
        side,
        shape,
      );
      points.forEach((point, i) => {
        const sign = signs.current.get(point.id);
        const spot = placed[i]!;
        if (!sign) return;
        sign.style.transform = at(spot);
        sign.style.setProperty("--tip", `${Math.round(spot.tip ?? 0)}deg`);
        sign.toggleAttribute("data-off", spot.tip !== undefined);
      });
      const turn = radarTurn(lies, view.us.yaw);
      if (picture.current) {
        const under = sheetUnder(lies, view.us, side, reach);
        picture.current.style.inlineSize = px(under.width * pixel);
        picture.current.style.blockSize = px(under.height * pixel);
        picture.current.style.transform =
          `translate(${px(wide / 2)}, ${px(wide / 2)}) rotate(${turn.toFixed(2)}deg) ` +
          `translate(${px(under.x * pixel)}, ${px(under.y * pixel)})`;
      }
      if (ticks.current) ticks.current.style.transform = `rotate(${turn.toFixed(1)}deg)`;
      if (north.current) {
        const angle = (turn * Math.PI) / 180;
        const out = side / 2 - FRONT_RING / 2;
        north.current.style.transform = at({ x: Math.sin(angle) * out, y: -Math.cos(angle) * out });
      }
    };
    move();
    return () => {
      cancelAnimationFrame(frame);
      resized.disconnect();
    };
  }, [link]);

  const keep =
    <K, E extends HTMLElement>(all: Map<K, E>, key: K) =>
    (el: E | null) => {
      if (el) all.set(key, el);
      else all.delete(key);
    };

  return (
    <div
      ref={root}
      className={css.radar}
      data-shape={shape}
      data-size={size}
      data-paper={sheet?.placement ? "" : undefined}
      style={{ "--share": radarSizeScale(size) } as CSSProperties}
      role="img"
      aria-label="Radar"
    >
      <div className={css.radarGlass}>
        {sheet && <img ref={picture} className={css.radarSheet} src={sheet.src} alt="" draggable={false} />}
        <i className={css.radarAhead} />
      </div>
      {shape === "round" && (
        <>
          <div className={css.radarRing}>
            <i ref={ticks} />
          </div>
          <span ref={north} className={css.radarNorth}>
            N
          </span>
        </>
      )}
      {items.map((item) => (
        <i key={keyOf(item)} ref={keep(dots.current, keyOf(item))} className={css.dot} data-kind={item.kind} />
      ))}
      <svg ref={us} className={css.us} viewBox="0 0 20 20" aria-hidden="true">
        <path d="M10 1l6 16-6-3.5L4 17z" />
      </svg>
      {points.map((point) => (
        <MapSign key={point.id} point={point} name={names.get(point.id)?.title} keep={keep(signs.current, point.id)} />
      ))}
    </div>
  );
}

const px = (n: number) => `${Math.round(n * 10) / 10}px`;
