"use client";

// Through a scope or the binoculars, and with the mortar set up (design/enemy-territory/sights.js). The HUD's corners stay
// around it. No distances and no number for the zoom: the original has neither.
import { useId, useRef } from "react";
import type { HudParts } from "@/lib/et/hud/link";
import type { Source } from "@/lib/et/hud/source";
import { useSource } from "@/lib/et/hud/useSource";
import type { Live } from "@/lib/et/hud/view";
import { type Inks, inksOf } from "./inks";
import { HIGH, type MortarView, paintDirection, paintHeight } from "./mortarPainter";
import { flatScale, fromMiddle, glassesShape, scopeShape } from "./optics";
import css from "./Sights.module.scss";
import { useLive } from "./useLive";
import type { Stage } from "./useStage";

interface Props {
  parts: Pick<HudParts, "sight" | "live" | "fireteam">;
  stage: Stage;
}
export function Sights({ parts, stage }: Props) {
  const sight = useSource(parts.sight);
  const mates = useSource(parts.fireteam)?.mates.length ?? 0;
  switch (sight?.kind) {
    case "scope":
      return <Scope live={parts.live} stage={stage} />;
    case "binoculars":
      return <Glasses stage={stage} mates={mates} />;
    case "mortar":
      return <Mortar live={parts.live} view={sight} stage={stage} mates={mates} />;
    default:
      return null;
  }
}

const Picture = ({ stage: { width, height }, children }: { stage: Stage; children: React.ReactNode }) => (
  <svg
    className={css.sight}
    viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`}
    style={{ width, height }}
    aria-hidden="true"
  >
    {children}
  </svg>
);
const Hairs = ({ d }: { d: string }) => (
  <>
    <path className={css.edge} d={d} />
    <path className={css.hair} d={d} />
  </>
);

/** The arc at the foot fills from its middle: full, the shot goes where one looks. */
function Scope({ live, stage }: { live: Source<Live>; stage: Stage }) {
  const { r, dark, posts, hairs, arc } = scopeShape(stage);
  const steady = useRef<SVGPathElement>(null);
  const glass = useId();
  const last = useRef("");
  useLive(() => {
    const { dasharray, dashoffset } = fromMiddle(1 - live.get().spread);
    if (!steady.current || (last.current === dasharray && steady.current.hasAttribute("stroke-dasharray"))) return;
    last.current = dasharray;
    steady.current.setAttribute("stroke-dasharray", dasharray);
    steady.current.setAttribute("stroke-dashoffset", dashoffset);
  }, live);
  return (
    <Picture stage={stage}>
      <radialGradient id={glass}>
        <stop offset="0.86" stopColor="#0d0a05" stopOpacity="0" />
        <stop offset="1" stopColor="#0d0a05" stopOpacity="0.75" />
      </radialGradient>
      <circle r={r} fill={`url(#${glass})`} />
      <path className={css.dark} fillRule="evenodd" d={dark} />
      <circle className={css.rim} r={r} />
      <path className={css.post} d={posts} />
      <Hairs d={hairs} />
      <path className={css.trackEdge} d={arc} />
      <path className={css.track} d={arc} />
      <path ref={steady} className={css.steady} d={arc} pathLength={100} />
    </Picture>
  );
}

function Glasses({ stage, mates }: { stage: Stage; mates: number }) {
  const { dark, rim, hairs, under } = glassesShape(stage, mates);
  const shade = useId();
  return (
    <Picture stage={stage}>
      <path className={css.dark} fillRule="evenodd" d={dark} />
      <path className={css.rim} d={rim} />
      {under && (
        <>
          <radialGradient id={shade}>
            <stop offset="0.72" stopColor="#0d0a05" stopOpacity="0.94" />
            <stop offset="1" stopColor="#0d0a05" stopOpacity="0" />
          </radialGradient>
          <ellipse cx={under.x} cy={under.y} rx={under.rx} ry={under.ry} fill={`url(#${shade})`} />
        </>
      )}
      <Hairs d={hairs} />
    </Picture>
  );
}

interface MortarProps {
  live: Source<Live>;
  view: MortarView;
  stage: Stage;
  mates: number;
}
function Mortar({ live, view, stage, mates }: MortarProps) {
  const across = flatScale(stage, mates);
  const flat = useRef<HTMLCanvasElement>(null);
  const high = useRef<HTMLCanvasElement>(null);
  const inks = useRef<Inks | null>(null);
  useLive(() => {
    const now = live.get().mortar;
    if (!now || !flat.current || !high.current) return;
    inks.current ??= inksOf(flat.current);
    const ratio = stage.scale * window.devicePixelRatio;
    for (const [canvas, size] of [
      [flat.current, across],
      [high.current, HIGH],
    ] as const) {
      const width = Math.round(size.width * ratio);
      if (canvas.width === width) continue;
      canvas.width = width;
      canvas.height = Math.round(size.height * ratio);
    }
    const [flatPen, highPen] = [flat.current.getContext("2d"), high.current.getContext("2d")];
    if (flatPen) paintDirection(flatPen, inks.current, ratio, now.heading, view, across);
    if (highPen) paintHeight(highPen, inks.current, ratio, now.up, view);
  }, live);
  return (
    <div className={css.mortar}>
      <div className={css.flat} style={{ inlineSize: across.width, insetInlineStart: -across.x }}>
        <canvas ref={flat} role="img" aria-label="Where the mortar points" />
      </div>
      <div className={css.high}>
        <canvas ref={high} role="img" aria-label="How high the mortar points" />
      </div>
    </div>
  );
}
