// The shapes of the sights, around the picture's middle at 0, 0: the scope's circle, the binoculars' two, and what is on
// the mortar's scales. Pure, so it is unit tested. The design is design/enemy-territory/sights.js.
import type { PictureSize } from "@/lib/et/hud/world";

const n = (value: number): string => String(Math.round(value * 10) / 10);
const circle = (r: number): string =>
  `M${n(-r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0z`;
/** All of the picture but for a hole (fill-rule evenodd). */
const around = ({ width: w, height: h }: PictureSize, hole: string): string => `M${-w} ${-h}H${w}V${h}H${-w}z${hole}`;

/* ---- The scope ---- */

export interface ScopeShape {
  r: number;
  dark: string;
  posts: string;
  hairs: string;
  /** The arc at the foot of the circle that fills as the aim gets steady. */
  arc: string;
}
/** Half of the arc, in degrees, and how far it is inside the rim. */
const ARC = { half: 16, inside: 20 } as const;

export function scopeShape(size: PictureSize): ScopeShape {
  // Clear of the time above it.
  const r = Math.round(size.height / 2 - 50 * (size.height / 900) ** 0.45);
  const near = r * 0.42;
  const on = r - ARC.inside;
  const at = (degrees: number) => {
    const turn = (degrees * Math.PI) / 180;
    return `${n(on * Math.sin(turn))} ${n(on * Math.cos(turn))}`;
  };
  return {
    r,
    dark: around(size, circle(r)),
    posts: `M${-r} 0H${n(-near)}M${n(near)} 0H${r}M0 ${n(near)}V${r - 34}`,
    hairs: `M${n(-near)} 0H${n(near)}M0 ${-r}V${n(near)}`,
    arc: `M${at(-ARC.half)}A${on} ${on} 0 0 0 ${at(ARC.half)}`,
  };
}
/** The dashes of a line as long as 100 that is filled from its middle. */
export const fromMiddle = (share: number): { dasharray: string; dashoffset: string } => {
  const long = Math.round(Math.min(1, Math.max(0, share)) * 1000) / 10;
  return { dasharray: `${long} 200`, dashoffset: String(long / 2 - 50) };
};

/* ---- The binoculars ---- */

export interface GlassesShape {
  dark: string;
  rim: string;
  hairs: string;
  /** Where the fireteam's faces reach into the glass it gets dark under them. */
  under: { x: number; y: number; rx: number; ry: number } | null;
}
/** The ticks of the line across: how far from the middle, how high. */
const TICKS = [
  [-300, 15],
  [-200, 32],
  [-100, 15],
  [0, 64],
  [100, 15],
  [200, 32],
  [300, 15],
] as const;
/** A face with its room, and the room before the first. */
const FACE = 74;
const BEFORE = 12;
/** Where the first face starts, and what the last one leaves of its room. */
const FACES_AT = 18;
const AFTER = 4;

/** `scale`: the HUD's. `mates`: how many faces stand in the corner. */
export function glassesShape(size: PictureSize & { scale: number }, mates: number): GlassesShape {
  const { width, height, scale } = size;
  const r = Math.round(height * 0.4);
  const x = Math.round(r * 0.56);
  const k = height / 900;
  // Both circles as one outline: each from one crossing to the other.
  const y = Math.sqrt(r * r - x * x);
  const rim = `M0 ${n(-y)}A${r} ${r} 0 1 0 0 ${n(y)}A${r} ${r} 0 1 0 0 ${n(-y)}z`;
  const reach = BEFORE + mates * FACE;
  const reachesIn = mates > 0 && reach * scale > width / 2 - x - r * 0.72;
  return {
    rim,
    dark: around(size, rim),
    hairs: `M${n(-360 * k)} 0H${n(360 * k)}${TICKS.map(([dx, high]) => `M${n(dx * k)} ${n((-high / 2) * k)}v${n(high * k)}`).join("")}`,
    under: reachesIn
      ? { x: -width / 2 + (reach - 142) * scale, y: height / 2 - 175 * scale, rx: 225 * scale, ry: 125 * scale }
      : null,
  };
}

/** How far from the picture's middle one sees through a sight: beyond it all is dark. Null: everywhere. */
export function glassReach(kind: "scope" | "binoculars" | "mortar" | undefined, size: PictureSize): number | null {
  if (kind === "scope") return scopeShape(size).r;
  return kind === "binoculars" ? size.height * 0.4 : null;
}

/* ---- The mortar ---- */

/** Pixels a degree. */
export const DEGREE = 6;

/** The scale of the direction, in the HUD's own pixels: its canvas, and where in it the scale's middle is. */
export interface FlatScale {
  width: number;
  height: number;
  x: number;
  y: number;
  /** From its middle to an end. */
  half: number;
}
const FLAT = { height: 88, y: 42, most: 250, least: 110, around: 20 } as const;
/** It lies beside the fireteam's faces: where those reach it, on a small picture, it is shorter. */
export function flatScale({ width, scale }: PictureSize & { scale: number }, mates: number): FlatScale {
  const faces = mates > 0 ? FACES_AT + mates * FACE - AFTER : 0;
  const free = Math.floor(width / scale / 2) - faces - FLAT.around;
  const half = Math.max(FLAT.least, Math.min(FLAT.most, free));
  return { width: 2 * (half + FLAT.around), height: FLAT.height, x: half + FLAT.around, y: FLAT.y, half };
}

/** From one direction to another by the shorter way, -180 to 180. */
export const wayTo = (from: number, to: number): number => ((((to - from + 180) % 360) + 360) % 360) - 180;

export interface Tick {
  /** Pixels from the scale's middle, plus as the degrees go up. */
  at: number;
  long: number;
  /** The mortar doesn't turn so far. */
  out: boolean;
  /** Every tenth one has its number, but for where the large one in the middle stands. */
  text: string;
}
export interface MortarScale {
  ticks: readonly Tick[];
  /** Where the mortar stops, as far as the scale shows it. */
  ends: readonly number[];
}
/** `half`: how much of the scale shows, from its middle. `round`: a compass, on which 360 is 0. */
export function mortarScale(
  now: number,
  { from, to }: Readonly<{ from: number; to: number }>,
  half: number,
  round: boolean,
): MortarScale {
  const way = (degree: number) => (round ? wayTo(now, degree) : degree - now);
  const width = round ? (((to - from) % 360) + 360) % 360 : to - from;
  const reach = half / DEGREE;
  // The number in the middle is wider than it is high.
  const clear = round ? 40 : 24;
  const [least, most] = [Math.ceil(now - reach), Math.floor(now + reach)];
  return {
    ticks: Array.from({ length: most - least + 1 }, (_, i): Tick => {
      const degree = least + i;
      const at = (degree - now) * DEGREE;
      const past = round ? (((degree - from) % 360) + 360) % 360 : degree - from;
      return {
        at,
        long: degree % 10 === 0 ? 18 : degree % 5 === 0 ? 12 : 7,
        out: past < 0 || past > width,
        text: degree % 10 === 0 && Math.abs(at) > clear ? String(round ? ((degree % 360) + 360) % 360 : degree) : "",
      };
    }),
    ends: [from, to].map((end) => way(end) * DEGREE).filter((at) => Math.abs(at) < half),
  };
}
