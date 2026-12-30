// The Nostalgia pack: sprays in the logo's colours, of the logo, Counter-Strike and the machines we grew up with. The
// owner picked them from design/nostalgia-sprays.html. sprays.ts lists them after the first twelve.
import { MARK_COLORS } from "@nostalgia/theme/src/mark";
import {
  ak,
  burst,
  circle,
  feather,
  GOLD,
  GOLD_DARK,
  INK,
  type Place,
  type Point,
  poly,
  SHADE,
  skull,
  type SprayArt,
  type SprayLayer,
  STEEL,
  STEEL_LIGHT,
  WHITE,
  wing,
} from "./sprayShapes";

const { red: RED, orange: ORANGE, yellow: YELLOW, teal: TEAL, cream: CREAM } = MARK_COLORS;
const TEAL_DARK = "#14827f";
const BLUE = "#3f74e8";
const PURPLE = "#5a3fa8";
const PINK = "#f0508c";
const NIGHT = "#1b1838";

/** The arch's stripes, from the outside in. */
const STRIPES = [RED, ORANGE, YELLOW] as const;

// ---- Shapes ----

const fmt = (n: number) => String(Math.round(n * 10) / 10);

const rect = (x0: number, y0: number, x1: number, y1: number, place?: Place) =>
  poly(
    [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ],
    place,
  );

/** A rectangle with round corners. */
function box(x0: number, y0: number, x1: number, y1: number, r: number): string {
  const [l, t, right, b] = [x0, y0, x1, y1].map(fmt);
  const [li, ti, ri, bi] = [x0 + r, y0 + r, x1 - r, y1 - r].map(fmt);
  return `M${li} ${t}L${ri} ${t}Q${right} ${t} ${right} ${ti}L${right} ${bi}Q${right} ${b} ${ri} ${b}L${li} ${b}Q${l} ${b} ${l} ${bi}L${l} ${ti}Q${l} ${t} ${li} ${t}Z`;
}

/** A detail inside another shape, without an outline of its own. */
const inside = (d: string, fill: string): SprayLayer => ({ d, fill, outline: false });
const plain = (layers: readonly SprayLayer[]): SprayLayer[] => layers.map((l) => ({ ...l, outline: false }));

/**
 * Layers in front of others: paintSpray draws every outline under all the colour, so what stands before something else
 * brings its dark edge with it.
 */
const inFront = (layers: readonly SprayLayer[], width = 6): SprayLayer[] => [
  {
    d: layers
      .filter((l) => l.fill && l.outline !== false)
      .map((l) => l.d)
      .join(""),
    fill: INK,
    line: INK,
    width,
    outline: false,
  },
  ...layers,
];

/** The striped arch round (cx, cy), flat at the foot; `radii` are the stripes' edges, from the outside in. */
function arch(cx: number, cy: number, radii: readonly [number, number, number, number], foot: number): SprayLayer[] {
  return STRIPES.map((fill, i) => {
    const [o, n] = [radii[i]!, radii[i + 1]!];
    const [ro, rn, y, f] = [o, n, cy, foot].map(fmt);
    return {
      d: `M${fmt(cx - o)} ${f}L${fmt(cx - o)} ${y}A${ro} ${ro} 0 0 1 ${fmt(cx + o)} ${y}L${fmt(cx + o)} ${f}L${fmt(cx + n)} ${f}L${fmt(cx + n)} ${y}A${rn} ${rn} 0 0 0 ${fmt(cx - n)} ${y}L${fmt(cx - n)} ${f}Z`,
      fill,
    };
  });
}

/** The logo (packages/theme/src/mark.ts), as filled shapes; the middle of its arch at (cx, cy). */
function logo(cx: number, cy: number, scale: number): SprayLayer[] {
  const foot = cy + 58 * scale;
  return [
    ...arch(cx, cy, [57.7 * scale, 44.5 * scale, 31.5 * scale, 18.3 * scale], foot),
    { d: rect(cx - 3.8 * scale, cy + 18 * scale, cx + 3.8 * scale, foot), fill: TEAL },
    { d: circle(cx, cy + 15 * scale, 12.5 * scale), fill: TEAL },
    inside(circle(cx - 4 * scale, cy + 11 * scale, 3.4 * scale), CREAM),
  ];
}

/** The part of a disc between two heights: a stripe of a setting sun. */
function sunStripe(cx: number, cy: number, r: number, top: number, bottom: number): string {
  const half = (y: number) => Math.sqrt(Math.max(0, r * r - (y - cy) ** 2));
  const [a, b] = [half(top), half(bottom)];
  return `M${fmt(cx - a)} ${fmt(top)}L${fmt(cx + a)} ${fmt(top)}A${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(cx + b)} ${fmt(bottom)}L${fmt(cx - b)} ${fmt(bottom)}A${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(cx - a)} ${fmt(top)}Z`;
}

/** A striped nine: a ring, and the stem that comes down its right side and turns in. */
function nine(cx: number): SprayLayer[] {
  const radii = [27, 20.5, 14, 7.5];
  const [ring, turn, end] = [40, 82, cx - 16];
  const rings = STRIPES.map((fill, i) => ({
    d: circle(cx, ring, radii[i]!) + circle(cx, ring, radii[i + 1]!),
    fill,
    evenodd: true,
  }));
  const stems = STRIPES.map((fill, i) => {
    const [o, n] = [radii[i]!, radii[i + 1]!];
    return {
      d: `M${cx + o} ${ring}L${cx + o} ${turn}A${o} ${o} 0 0 1 ${cx} ${turn + o}L${end} ${turn + o}L${end} ${turn + n}L${cx} ${turn + n}A${n} ${n} 0 0 0 ${cx + n} ${turn}L${cx + n} ${ring}Z`,
      fill,
    };
  });
  return [...rings, ...stems];
}

/** SAVE, in the wordmark's five by seven letters. */
const SAVE = [
  ".#### .###. #...# #####",
  "#.... #...# #...# #....",
  "#.... #...# #...# #....",
  ".###. ##### #...# ####.",
  "....# #...# .#.#. #....",
  "....# #...# .#.#. #....",
  "####. #...# ..#.. #####",
];

/** Pixel letters: a path of each row's runs, `size` a pixel. */
const pixels = (rows: readonly string[], x: number, y: number, size: number): string =>
  rows
    .flatMap((row, r) =>
      [...row.matchAll(/#+/g)].map((run) =>
        // A hair taller than its row, so no seam shows under it.
        rect(x + run.index * size, y + r * size, x + (run.index + run[0].length) * size, y + (r + 1) * size + 0.2),
      ),
    )
    .join("");

// ---- The sprays ----

/** How the flashbang leans. */
const LEAN: Place = { origin: [64, 68], turn: 14, at: [64, 68] };
/** Where the chicken's tail feathers grow from, which way and how long; the lowest first. */
const TAIL: readonly (readonly [Point, number, number, string])[] = [
  [[48, 78], 188, 42, TEAL],
  [[48, 76], 208, 46, YELLOW],
  [[48, 74], 228, 48, ORANGE],
  [[50, 72], 248, 48, RED],
];

export const NOSTALGIA_PACK: readonly SprayArt[] = [
  { id: "rainbow-n", name: "Rainbow n", layers: logo(64, 62, 0.98) },
  {
    id: "winged-n",
    name: "Winged n",
    layers: [
      ...wing([81, 66], 1, 0.49, WHITE, SHADE),
      ...wing([47, 66], -1, 0.49, WHITE, SHADE),
      ...inFront(logo(64, 62, 0.54)),
    ],
  },
  {
    id: "one-coin",
    name: "One more coin",
    layers: [
      { d: circle(64, 64, 57), fill: GOLD_DARK },
      inside(circle(64, 62, 54), GOLD),
      { d: circle(64, 62, 46), line: GOLD_DARK, width: 3, outline: false },
      ...inFront(logo(64, 59, 0.54), 5),
      { d: "M24 44Q30 28 44 20", line: "#fff3b8", width: 5, outline: false },
    ],
  },
  {
    id: "sunset-ak",
    name: "Sunset AK",
    layers: [
      { d: sunStripe(64, 64, 54, 10, 44), fill: YELLOW },
      { d: sunStripe(64, 64, 54, 44, 64), fill: ORANGE },
      { d: sunStripe(64, 64, 54, 68, 82), fill: ORANGE },
      { d: sunStripe(64, 64, 54, 87, 98), fill: RED },
      { d: sunStripe(64, 64, 54, 104, 113), fill: PINK },
      ...inFront(ak({ origin: [56, 16], scale: 1.04, turn: -20, at: [64, 66] })),
    ],
  },
  {
    id: "trooper",
    name: "Trooper",
    layers: [
      { d: "M26 86L102 86L98 106Q90 121 64 121Q38 121 30 106Z", fill: NIGHT },
      inside(box(48, 98, 80, 114, 6), "#4a4478"),
      { d: "M56 102L56 110M64 102L64 110M72 102L72 110", line: NIGHT, width: 3, outline: false },
      { d: "M12 66C12 30 34 8 64 8C94 8 116 30 116 66Z", fill: TEAL },
      inside("M12 66C13 58 14 52 16 47L112 47C114 52 115 58 116 66Z", TEAL_DARK),
      { d: "M26 34Q34 21 48 16", line: "#a9efe5", width: 5, outline: false },
      ...plain(arch(64, 34, [17, 12.5, 8, 3.5], 46)),
      { d: rect(6, 62, 122, 72), fill: NIGHT },
      { d: box(16, 68, 112, 93, 10), fill: YELLOW },
      inside("M16 82L112 82L112 83Q112 93 102 93L26 93Q16 93 16 83Z", ORANGE),
      inside(poly("28 73 48 73 40 80 26 80"), CREAM),
    ],
  },
  {
    id: "flashed",
    name: "Flashed",
    layers: [
      { d: burst(64, 64, 12, 61, 46), fill: RED },
      inside(burst(64, 64, 12, 52, 38), ORANGE),
      inside(burst(64, 64, 12, 43, 30), YELLOW),
      inside(burst(64, 64, 12, 35, 24), WHITE),
      { d: rect(50, 44, 78, 100, LEAN), fill: STEEL, line: INK, width: 3 },
      inside(rect(50, 54, 78, 60, LEAN), TEAL),
      inside(rect(50, 84, 78, 90, LEAN), TEAL),
      inside([54, 63, 72].map((x) => rect(x, 65, x + 4, 79, LEAN)).join(""), INK),
      { d: rect(56, 34, 72, 44, LEAN), fill: STEEL_LIGHT, line: INK, width: 3 },
      { d: poly("70 34 80 38 86 62 82 64 76 44 70 42", LEAN), fill: STEEL_LIGHT, line: INK, width: 2.5 },
    ],
  },
  {
    id: "chicken",
    name: "Rainbow chicken",
    layers: [
      {
        d: "M56 100L52 118M52 118L42 120M52 118L60 120M74 100L76 118M76 118L66 120M76 118L86 120",
        line: ORANGE,
        width: 4.5,
      },
      ...TAIL.map(([base, deg, length, fill]) => ({ d: feather(base, deg, length, 15), fill })),
      { d: "M78 24C74 14 82 10 86 16C88 8 98 8 98 16C104 12 110 18 106 26Z", fill: RED },
      { d: poly("108 36 124 43 108 50"), fill: ORANGE },
      {
        d: "M74 40C74 26 84 20 94 20C106 20 113 30 111 42C109 54 104 60 104 74C104 94 88 104 66 104C44 104 32 90 34 72C36 62 44 60 52 64C64 68 74 58 74 40Z",
        fill: WHITE,
        line: INK,
        width: 3,
      },
      { d: "M108 49C115 52 115 64 109 66C102 64 102 54 108 49Z", fill: RED, line: INK, width: 2.5 },
      inside("M50 76C60 84 74 82 84 72C86 86 76 94 66 94C56 94 50 86 50 76Z", SHADE),
      inside(circle(97, 36, 4), INK),
    ],
  },
  {
    id: "joystick",
    name: "Joystick",
    layers: [
      { d: rect(58, 48, 70, 88), fill: STEEL_LIGHT },
      { d: poly("44 86 50 76 78 76 84 86"), fill: STEEL },
      { d: box(10, 86, 118, 121, 9), fill: ORANGE },
      inside(rect(10, 95, 118, 104), YELLOW),
      inside(rect(10, 104, 118, 112), RED),
      inside("M10 112L118 112L118 114Q118 121 111 121L17 121Q10 121 10 114Z", TEAL),
      { d: circle(64, 32, 25), fill: RED },
      inside(circle(55, 23, 7), "#ffb3a6"),
      { d: rect(90, 82, 106, 86), fill: BLUE },
      { d: rect(22, 82, 38, 86), fill: YELLOW },
    ],
  },
  {
    id: "arcade",
    name: "Arcade",
    layers: [
      {
        d: poly("32 5 96 5 100 24 94 30 94 64 106 80 100 88 100 122 28 122 28 88 22 80 34 64 34 30 28 24"),
        fill: PURPLE,
      },
      // The lit sign.
      inside(poly("35 9 93 9 95 22 33 22"), YELLOW),
      inside(rect(37, 12, 91, 15), RED),
      inside(rect(36, 15, 92, 18.5), ORANGE),
      // The screen.
      inside(rect(40, 30, 88, 62), NIGHT),
      inside(sunStripe(64, 48, 14, 34, 45), YELLOW),
      inside(sunStripe(64, 48, 14, 47, 51), ORANGE),
      inside(sunStripe(64, 48, 14, 53, 56), PINK),
      inside(rect(40, 57, 88, 62), TEAL),
      // The controls.
      inside(poly("36 67 92 67 101 79 27 79"), RED),
      { d: "M46 74L46 66", line: STEEL_LIGHT, width: 3, outline: false },
      inside(circle(46, 64, 4.5) + circle(66, 73, 3.4), YELLOW),
      inside(circle(77, 73, 3.4), TEAL),
      inside(circle(88, 73, 3.4), CREAM),
      // The coin door.
      inside(rect(34, 90, 40, 120) + rect(88, 90, 94, 120), ORANGE),
      inside(box(48, 92, 80, 116, 4), NIGHT),
      inside(rect(55, 98, 58, 107) + rect(70, 98, 73, 107), YELLOW),
    ],
  },
  {
    id: "mixtape",
    name: "Mixtape",
    layers: [
      { d: box(6, 24, 122, 104, 8), fill: NIGHT },
      inside(box(14, 31, 114, 86, 5), CREAM),
      inside(rect(14, 47, 114, 55), RED),
      inside(rect(14, 55, 114, 63), ORANGE),
      inside(rect(14, 63, 114, 71), YELLOW),
      inside(rect(14, 71, 114, 77), TEAL),
      { d: "M22 39L82 39", line: NIGHT, width: 2.5, outline: false },
      inside(rect(94, 35, 106, 43), RED),
      inside(box(28, 48, 100, 76, 13), NIGHT),
      inside(circle(44, 62, 10) + circle(84, 62, 10), WHITE),
      inside(circle(44, 62, 4.5) + circle(84, 62, 4.5), NIGHT),
      {
        d: [44, 84]
          .map((x) => `M${x} 52L${x} 55M${x} 69L${x} 72M${x - 10} 62L${x - 7} 62M${x + 7} 62L${x + 10} 62`)
          .join(""),
        line: NIGHT,
        width: 3,
        outline: false,
      },
      inside(rect(58, 55, 70, 69), "#6b4a2f"),
      inside(poly("34 104 38 91 90 91 94 104"), "#3d3868"),
      inside(circle(48, 98, 2.6) + circle(80, 98, 2.6), CREAM),
    ],
  },
  {
    id: "save-game",
    name: "Save game",
    layers: [
      { d: "M16 10L98 10L118 30L118 112Q118 118 112 118L16 118Q10 118 10 112L10 16Q10 10 16 10Z", fill: BLUE },
      inside(rect(32, 10, 92, 44), "#c8ced6"),
      inside(rect(70, 15, 82, 39), NIGHT),
      inside(box(22, 56, 106, 118, 4), CREAM),
      inside(rect(22, 100, 106, 106), RED),
      inside(rect(22, 106, 106, 112), ORANGE),
      inside(rect(22, 112, 106, 118), YELLOW),
      inside(pixels(SAVE, 29.5, 65, 3), NIGHT),
    ],
  },
  { id: "ninety-nine", name: "Class of ’99", layers: [...nine(34), ...nine(93)] },
  {
    id: "rainbow-skull",
    name: "Rainbow skull",
    layers: [...arch(64, 62, [58, 48, 38, 28], 116), ...inFront(skull(64, 82, 0.7))],
  },
];
