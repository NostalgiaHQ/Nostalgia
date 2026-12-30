// What Nostalgia's sprays are drawn from: a spray's layers, the geometry that places them, the colours several sprays
// use, and the drawings more than one shows (the AK, the skull, wings).

/** The size the sprays are drawn at, and the space their paths are in. */
export const ART_SIZE = 128;

/**
 * One shape: an SVG path (absolute M, L, C, Q, A and Z), filled, stroked, or both. Every shape gets the dark outline
 * under all the colour, unless `outline` is false (details drawn inside a shape).
 */
export type SprayLayer = {
  d: string;
  fill?: string;
  line?: string;
  width?: number;
  evenodd?: boolean;
  outline?: boolean;
};
export type SprayArt = { id: string; name: string; layers: readonly SprayLayer[] };

// ---- Geometry ----

export type Point = readonly [number, number];
/** Where a shape drawn in its own space goes: moved so `origin` is at 0, flipped, scaled, turned, then put `at`. */
export type Place = { origin?: Point; flip?: boolean; scale?: number; turn?: number; at?: Point };

const fmt = (n: number) => String(Math.round(n * 10) / 10);

function placer({ origin = [0, 0], flip = false, scale = 1, turn = 0, at = [0, 0] }: Place) {
  const a = (turn * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return ([x, y]: Point): Point => {
    const lx = (x - origin[0]) * scale * (flip ? -1 : 1);
    const ly = (y - origin[1]) * scale;
    return [at[0] + lx * cos - ly * sin, at[1] + lx * sin + ly * cos];
  };
}

/** Corners as "x y x y …", as the sprays below write them, or as points. */
type Corners = string | readonly Point[];

function corners(list: Corners): readonly Point[] {
  if (typeof list !== "string") return list;
  const n = list.trim().split(/\s+/).map(Number);
  return Array.from({ length: n.length / 2 }, (_, i): Point => [n[2 * i]!, n[2 * i + 1]!]);
}

/** A closed polygon. */
export function poly(points: Corners, place: Place = {}): string {
  const p = placer(place);
  return `M${corners(points)
    .map((q) => p(q).map(fmt).join(" "))
    .join("L")}Z`;
}

/** Moves a path made of absolute M, L, C, Q and Z commands. */
export function shape(d: string, place: Place): string {
  const p = placer(place);
  return d.replace(/([MLCQ])([^MLCQZ]*)/g, (_, cmd: string, args: string) => {
    const n = args
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    const out: string[] = [];
    for (let i = 0; i + 1 < n.length; i += 2)
      out.push(
        p([n[i]!, n[i + 1]!])
          .map(fmt)
          .join(" "),
      );
    return cmd + out.join(" ");
  });
}

export const circle = (cx: number, cy: number, r: number) =>
  `M${fmt(cx - r)} ${fmt(cy)}A${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(cx + r)} ${fmt(cy)}A${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(cx - r)} ${fmt(cy)}Z`;

const rad = (deg: number) => (deg * Math.PI) / 180;

/** A feather: from `base`, `length` long towards `deg` (0 is right, 90 down), with a round tip. */
export function feather([x, y]: Point, deg: number, length: number, width: number): string {
  const dx = Math.cos(rad(deg));
  const dy = Math.sin(rad(deg));
  const px = (-dy * width) / 2;
  const py = (dx * width) / 2;
  const tx = x + dx * (length - width / 2);
  const ty = y + dy * (length - width / 2);
  const r = fmt(width / 2);
  return `M${fmt(x + px)} ${fmt(y + py)}L${fmt(tx + px)} ${fmt(ty + py)}A${r} ${r} 0 0 0 ${fmt(tx - px)} ${fmt(ty - py)}L${fmt(x - px)} ${fmt(y - py)}Z`;
}

/** A spread wing from its shoulder at `root`, out to the right (`side` 1) or the left (-1). */
export function wing(root: Point, side: 1 | -1, scale: number, colour: string, shade: string): SprayLayer[] {
  // The wing's bone rises from the shoulder and curves out; the feathers hang from it, longest at the tip.
  const bone = (t: number): Point => {
    // A quadratic curve from the shoulder, bent towards (10, -34), ending at the tip (46, -40).
    const x = 2 * (1 - t) * t * 10 + t * t * 46;
    const y = 2 * (1 - t) * t * -34 + t * t * -40;
    return [root[0] + side * x * scale, root[1] + y * scale];
  };
  const angle = (t: number) => {
    const deg = 108 - 88 * t;
    return side === 1 ? deg : 180 - deg;
  };
  const layers: SprayLayer[] = [];
  const quills = 8;
  for (let i = quills - 1; i >= 0; i--) {
    const t = 0.16 + (0.84 * i) / (quills - 1);
    layers.push({
      d: feather(bone(t), angle(t), (30 + 18 * t) * scale, 11 * scale),
      fill: colour,
      line: "#15130e",
      width: 1.4,
    });
  }
  for (let i = 5; i >= 0; i--) {
    const t = 0.08 + (0.8 * i) / 5;
    layers.push({
      d: feather(bone(t), angle(t), (16 + 8 * t) * scale, 12 * scale),
      fill: shade,
      line: "#15130e",
      width: 1.4,
      outline: false,
    });
  }
  const arm = [0, 0.25, 0.5, 0.75, 1].map(bone);
  layers.push({
    d: `M${arm.map((q) => q.map(fmt).join(" ")).join("L")}`,
    line: colour,
    width: 9 * scale,
  });
  return layers;
}

/** A star burst: `points` spikes between two radii. */
export function burst(cx: number, cy: number, points: number, outer: number, inner: number, turn = 0): string {
  const corners: Point[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rad(turn + (180 * i) / points - 90);
    corners.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return poly(corners);
}

// ---- Colours ----

export const INK = "#15130e";
export const WHITE = "#f6f2e6";
export const SHADE = "#d3cab0";
export const BONE = "#efe6cf";
export const GOLD = "#f4c23a";
export const GOLD_DARK = "#b98420";
export const STEEL = "#4a5058";
export const STEEL_LIGHT = "#88919b";
export const WOOD = "#b5652b";
export const WOOD_DARK = "#7c3f17";

// ---- Drawings ----

/** The AK, facing right in its own space. */
export function ak(place: Place): SprayLayer[] {
  const at = (points: string, fill: string): SprayLayer => ({ d: poly(points, place), fill });
  return [
    at("0 8 24 3 24 13 6 20 0 20", WOOD),
    at("33 12 41 12 38 27 30 26", WOOD_DARK),
    at("46 12 56 12 58 20 62 27 66 31 57 37 52 31 48 22", STEEL),
    at("24 3 62 3 62 13 24 13", STEEL),
    at("57 0 61 0 62 3 56 3", STEEL),
    at("62 1 80 1 80 5 62 5", WOOD_DARK),
    at("62 5 82 5 82 12 64 13 62 13", WOOD),
    at("80 0 85 0 85 10 80 10", STEEL),
    at("82 6 107 6 107 9 82 9", STEEL),
    at("99 1 102 1 103 6 98 6", STEEL),
    at("106 5 113 5 113 10 106 10", STEEL),
  ];
}

/** A skull, 128 wide at `scale` 1, its middle at (cx, cy). */
export function skull(cx: number, cy: number, scale: number): SprayLayer[] {
  const place: Place = { origin: [64, 62], scale, at: [cx, cy] };
  const eye = "M38 60 Q38 48 50 50 Q58 52 57 62 Q55 72 46 71 Q38 69 38 60 Z";
  return [
    {
      d: shape(
        "M64 18 C38 18 24 36 24 58 C24 72 31 82 40 88 L40 100 Q40 106 46 106 L82 106 Q88 106 88 100 L88 88 C97 82 104 72 104 58 C104 36 90 18 64 18 Z",
        place,
      ),
      fill: BONE,
    },
    { d: shape(eye, place) + shape(eye, { ...place, flip: true, origin: [64, 62] }), fill: INK, outline: false },
    { d: shape("M64 72 L58 84 L70 84 Z", place), fill: INK, outline: false },
    {
      d: shape("M46 94 L82 94 M54 94 L54 106 M64 94 L64 106 M74 94 L74 106", place),
      line: INK,
      width: 2.4,
      outline: false,
    },
  ];
}
