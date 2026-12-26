// Nostalgia's mark on festive days, the way design/festive-logo.html's option B dressed the first one: the arch takes
// the day's colours, and the joystick in its doorway becomes the day's own thing on the same shaft. SVG text in the
// mark's 128 box, for Nostalgia Server's title bar, frag16.com's header and both tab icons.
//
// No ids, so a page can show a mark twice (the header and its card), and no styles, which Nostalgia Server's page policy
// would block in an inline SVG: the flames' flicker and April Fools' turn are in scss/_festive.scss. Drawings stay
// inside FAVICON_BOX, so the tab icon shows all of each.
import { BALL, MARK_COLORS, SHAFT, SHINE, STRIPE_WIDTH, STRIPES } from "../mark.ts";
import type { FestiveDay } from "./days.ts";

/** Each day's colours, kept flat. */
const C = {
  cream: "#f4f0dc",
  outline: "#1e2119",
  red: "#dd4b3c",
  green: "#5aa344",
  greenDark: "#2f6b28",
  leaf: "#8fcf5f",
  gold: "#f0c24a",
  orange: "#ec8a2c",
  orangeDark: "#a9561a",
  pink: "#f07fac",
  purple: "#a586e0",
  blue: "#6fa8e8",
  icy: "#c6e6fa",
  night: "#6b7fd0",
  brown: "#6b4226",
  beet: "#e7609d",
  terminal: "#a9c76c",
  pastel: "#8fc6ec",
  terracotta: "#c9602c",
  marigold: "#f39a1e",
  magenta: "#d9509a",
  glow: "#ffd65c",
  carved: "#3a2410",
} as const;

/** The tab icon's view: the mark's box with room for what a festive drawing puts past it. */
export const FAVICON_BOX = "-8 -8 144 144";

const round = (value: number) => Math.round(value * 100) / 100;
const at = (x: number, y: number, body: string, scale = 1, rotate = 0) =>
  `<g transform="translate(${x} ${y})${rotate ? ` rotate(${rotate})` : ""}${scale === 1 ? "" : ` scale(${scale})`}">${body}</g>`;
/** A point on a circle around the arch's centre, at `degrees` clockwise from the right: its top is at 270. */
function point(degrees: number, radius = 51): [number, number] {
  const radians = (degrees * Math.PI) / 180;
  return [round(64 + radius * Math.cos(radians)), round(60 + radius * Math.sin(radians))];
}
function starPoints(cx: number, cy: number, outer: number, inner: number, tips = 5): string {
  return Array.from({ length: tips * 2 }, (_, index) => {
    const radians = ((-90 + (index * 180) / tips) * Math.PI) / 180;
    const radius = index % 2 ? inner : outer;
    return `${round(cx + radius * Math.cos(radians))},${round(cy + radius * Math.sin(radians))}`;
  }).join(" ");
}

type Three = readonly [outer: string, middle: string, inner: string];

/** The arch in three colours, from the outside in. */
const arch = (colors: Three, dashes = "") =>
  STRIPES.map(
    ({ d }, index) =>
      `<path d="${d}" fill="none" stroke="${colors[index]}" stroke-width="${STRIPE_WIDTH}"${dashes ? ` stroke-dasharray="${dashes}"` : ""}/>`,
  ).join("");
/** The arch with its left half in one set of colours and its right half in another. */
const halves = (left: Three, right: Three) =>
  [51, 38, 25]
    .map((radius, index) => {
      const half = (x: number, sweep: number, stroke: string) =>
        `<path d="M${x} 118V60A${radius} ${radius} 0 0 ${sweep} 64 ${60 - radius}" fill="none" stroke="${stroke}" stroke-width="${STRIPE_WIDTH}"/>`;
      return half(64 - radius, 1, left[index]!) + half(64 + radius, 0, right[index]!);
    })
    .join("");
const shaft = (stroke: string = MARK_COLORS.teal) =>
  `<path d="${SHAFT.d}" stroke="${stroke}" stroke-width="${SHAFT.width}"/>`;
/** The joystick, its ball in `fill`. */
const stick = (fill: string = MARK_COLORS.teal, stem = fill) =>
  shaft(stem) + dot(BALL.cx, BALL.cy, BALL.r, fill) + dot(SHINE.cx, SHINE.cy, SHINE.r, MARK_COLORS.cream);
/** The day's own thing on the shaft, in the ball's place. */
const topped = (body: string, stem: string, scale = 1, y: number = BALL.cy) => shaft(stem) + at(64, y, body, scale);

const dot = (x: number, y: number, radius: number, fill: string) =>
  `<circle cx="${x}" cy="${y}" r="${radius}" fill="${fill}"/>`;

/** A flame standing on 0,0, 14 tall; scss/_festive.scss makes it flicker. */
const flame = (x: number, y: number, scale = 1) =>
  at(
    x,
    y,
    `<g class="festive-flame"><path d="M0 -14 Q6 -6 0 0 Q-6 -6 0 -14Z" fill="${C.gold}" stroke="${C.orange}" stroke-width="1.6"/></g>`,
    scale,
  );
function burst(lines: string, dots: string): string {
  let body = "";
  for (let index = 0; index < 8; index++) {
    const a = (index * Math.PI) / 4;
    const b = a + Math.PI / 8;
    body += `<line x1="${round(6 * Math.cos(a))}" y1="${round(6 * Math.sin(a))}" x2="${round(18 * Math.cos(a))}" y2="${round(18 * Math.sin(a))}" stroke="${lines}" stroke-width="4" stroke-linecap="round"/>`;
    body += dot(round(14 * Math.cos(b)), round(14 * Math.sin(b)), 2.2, dots);
  }
  return body + dot(0, 0, 4, dots);
}
const tulip = (fill: string) =>
  `<path d="M0 14 C-9 10 -12 2 -10 -3 C-6 3 -3 7 0 11Z" fill="${C.green}" stroke="${C.outline}" stroke-width="1.5"/><path d="M-9 -1 C-11 -10 -9 -16 -7 -18 L-3.5 -12 L0 -19 L3.5 -12 L7 -18 C9 -16 11 -10 9 -1 Q0 5 -9 -1Z" fill="${fill}" stroke="${C.outline}" stroke-width="2" stroke-linejoin="round"/>`;
function shamrock(): string {
  const leaf = (rotate: number) =>
    `<path d="M0 0 C-9 -4 -12 -14 -5 -16 C-2 -17 0 -14 0 -12 C0 -14 2 -17 5 -16 C12 -14 9 -4 0 0Z" transform="rotate(${rotate})"/>`;
  return `<g fill="${C.green}" stroke="${C.outline}" stroke-width="2" stroke-linejoin="round">${leaf(0)}${leaf(120)}${leaf(240)}</g>`;
}
const leaf = (fill: string) =>
  `<path d="M0 -18 C11 -10 13 3 0 16 C-13 3 -11 -10 0 -18Z" fill="${fill}" stroke="${C.outline}" stroke-width="2" stroke-linejoin="round"/><path d="M0 -13 V20 M0 -4 l6 -5 M0 2 l-6 -5 M0 8 l6 -5" stroke="${C.orangeDark}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
const diya = () =>
  `${flame(0, -2)}<path d="M-16 -2 Q0 4 16 -2 Q13 10 0 11 Q-13 10 -16 -2Z" fill="${C.terracotta}" stroke="${C.outline}" stroke-width="2" stroke-linejoin="round"/><path d="M-10 4 h4 M-2 6 h4 M6 4 h4" stroke="${C.gold}" stroke-width="1.8"/>`;
const star = (x: number, y: number, outer: number, fill: string, tips = 5) =>
  `<polygon points="${starPoints(x, y, outer, outer * 0.42, tips)}" fill="${fill}"/>`;
/** The night half of an equinox: its three blues, and stars on them. */
const NIGHT: Three = [C.night, "#5266b4", "#3d4f96"];
const stars = () => dot(...point(330), 2.4, C.cream) + dot(...point(296, 38), 2, C.cream) + dot(113, 86, 2, C.cream);

/** Each festive day's mark, inside the 128 box but for what FAVICON_BOX leaves room for. */
const MARKS: Record<FestiveDay, () => string> = {
  // A night sky with fireworks.
  newYear: () =>
    arch([C.night, C.purple, C.gold]) +
    stick(C.gold) +
    at(16, 12, burst(C.pink, C.gold), 0.6) +
    at(112, 12, burst(C.blue, C.pink), 0.6),
  // A red lantern with gold caps.
  lunarNewYear: () =>
    arch([C.red, C.gold, C.red]) +
    topped(
      `<ellipse cx="0" cy="0" rx="14.5" ry="12.5" fill="${C.red}"/><path d="M-5 -11.5 V11.5 M5 -11.5 V11.5" stroke="${C.gold}" stroke-width="1.8"/><rect x="-7" y="-15" width="14" height="5" fill="${C.gold}"/><rect x="-7" y="10" width="14" height="5" fill="${C.gold}"/>`,
      C.gold,
    ),
  valentines: () =>
    arch([C.red, C.pink, C.red]) +
    topped(
      `<path d="M0 14 C-13 5 -17 -2 -15 -8 C-12 -15 -3 -14 0 -7 C3 -14 12 -15 15 -8 C17 -2 13 5 0 14Z" fill="${C.pink}"/>`,
      C.pink,
    ),
  // Four colours of powder, and a few splashes.
  holi: () =>
    arch([C.pink, C.gold, C.blue]) +
    stick(C.green) +
    dot(10, 14, 4.5, C.gold) +
    dot(118, 18, 4, C.green) +
    dot(24, 3, 3, C.blue) +
    dot(107, 3, 3, C.pink) +
    dot(122, 34, 2.4, C.orange) +
    dot(4, 30, 2.4, C.pink),
  // A tulip in the doorway.
  womensDay: () => arch([C.purple, C.pink, C.purple]) + topped(tulip(C.pink), C.green, 1, 82),
  stPatricks: () => arch([C.greenDark, C.green, C.leaf]) + topped(shamrock(), C.green, 1.05, 76),
  // Day and night alike; a sprout for the spring it brings in the north.
  marchEquinox: () =>
    halves([C.gold, C.glow, C.cream], NIGHT) +
    stars() +
    topped(
      `<g fill="${C.leaf}"><path d="M0 6 C-3 -8 -14 -11 -17 -4 C-12 3 -6 7 0 6Z"/><path d="M0 6 C3 -8 14 -11 17 -4 C12 3 6 7 0 6Z"/></g>`,
      C.leaf,
    ),
  // A crescent and its star: the circle of radius 14 less one of radius 11.5 beside it.
  ramadan: () =>
    arch([C.night, C.blue, C.gold]) +
    topped(`<path d="M5 -12.5 A14 14 0 1 0 12 8.5 A12 12 0 1 1 5 -12.500Z" fill="${C.gold}"/>`, C.gold, 1, 76) +
    star(71, 73, 6, C.gold),
  // The plain mark, turned over (festive-mark--turned): the n reads u.
  aprilFools: () => plain(),
  // A painted egg.
  easter: () =>
    arch([C.pastel, C.pink, C.gold]) +
    topped(
      `<path d="M0 -17 C9 -17 14 -4 14 3 A14 13 0 0 1 -14 3 C-14 -4 -9 -17 0 -17Z" fill="${C.pastel}"/><path d="M-13.5 1 l4.5 -4 4.5 4 4.5 -4 4.5 4 4.5 -4 4.5 4" stroke="${C.pink}" stroke-width="3.4" fill="none"/><path d="M-11 9 H11" stroke="${C.gold}" stroke-width="3"/>`,
      C.leaf,
    ),
  // Beetroot soup's pink, and a sprig of dill.
  saltibarsciai: () =>
    arch([C.beet, C.cream, C.beet]) +
    topped(
      `<path d="M0 8 V-15 M0 -3 L-10 -12 M0 -3 L10 -12 M0 5 L-13 -2 M0 5 L13 -2 M0 -9 L-5 -16 M0 -9 L5 -16" stroke="${C.green}" stroke-width="4" stroke-linecap="round" fill="none"/>`,
      C.green,
    ),
  // The sun rises over the arch, and stands in it.
  juneSolstice: () =>
    [200, 223.3, 246.6, 270, 293.4, 316.7, 340]
      .map((degrees) => {
        const [x0, y0] = point(degrees - 6, 57);
        const [x1, y1] = point(degrees, 67);
        const [x2, y2] = point(degrees + 6, 57);
        return `<polygon points="${x0},${y0} ${x1},${y1} ${x2},${y2}" fill="${C.orange}"/>`;
      })
      .join("") +
    arch([C.orange, C.gold, C.glow]) +
    stick(C.gold, C.orange),
  // A wreath of leaves and flowers, and the fern flower in the doorway.
  jonines: () => {
    let body = arch([C.greenDark, C.green, C.leaf]);
    for (const [degrees, fill] of [
      [185, C.cream],
      [211, C.gold],
      [238, C.blue],
      [265, C.red],
      [291, C.purple],
      [318, C.cream],
      [350, C.gold],
    ] as const) {
      const [x, y] = point(degrees, 49);
      body += dot(x, y, 7, fill) + dot(x, y, 2.4, C.orangeDark);
    }
    return body + topped(star(0, 0, 17, C.gold, 6) + dot(0, 0, 4, C.red), C.leaf);
  },
  // The arch in eight bits, and a block cursor.
  programmersDay: () =>
    arch([C.terminal, C.greenDark, C.terminal], "11 2.5") +
    topped(`<rect x="-10" y="-14" width="20" height="26" fill="${C.terminal}"/>`, C.terminal),
  // Day and night alike; a falling leaf for the autumn it brings in the north.
  septemberEquinox: () =>
    halves([C.orangeDark, C.orange, C.gold], NIGHT) + stars() + topped(leaf(C.red), C.orangeDark, 0.95, 74),
  // A steaming cup.
  coffee: () =>
    arch([C.brown, C.cream, C.brown]) +
    topped(
      `<path d="M9 -1 h3.5 a5 5 0 0 1 0 10 h-4" stroke="${C.cream}" stroke-width="3" fill="none"/><path d="M-13 -5 H10 V5 A9 9 0 0 1 1 14 H-4 A9 9 0 0 1 -13 5Z" fill="${C.cream}"/><path d="M-7 -9 q-3 -4 0 -8 M2 -9 q-3 -4 0 -8" stroke="${C.cream}" stroke-width="2.6" stroke-linecap="round" fill="none"/>`,
      C.cream,
    ),
  // An oil lamp in the doorway.
  diwali: () => arch([C.magenta, C.orange, C.gold]) + topped(diya(), C.terracotta, 1.05, 80),
  // A pumpkin.
  halloween: () =>
    arch([C.purple, C.carved, C.orange]) +
    topped(
      `<path d="M0 -10 q0 -6 5 -7" stroke="${C.green}" stroke-width="4" stroke-linecap="round" fill="none"/><g fill="${C.orange}" stroke="${C.orangeDark}" stroke-width="1.5"><ellipse cx="-8" cy="2" rx="8" ry="12"/><ellipse cx="8" cy="2" rx="8" ry="12"/><ellipse cx="0" cy="2" rx="8" ry="13"/></g><path d="M-9 1 l3.5 -6 3.5 6Z M2 1 l3.5 -6 3.5 6Z M-9 5 H9 L5 10 H-5Z" fill="${C.carved}"/>`,
      C.green,
    ),
  // Marigolds over the arch, and one in the doorway.
  muertos: () => {
    let body = arch([C.marigold, C.magenta, C.purple]);
    for (let index = 0; index <= 10; index++) body += dot(...point(180 + index * 18), 7, index % 2 ? C.gold : C.orange);
    let flower = "";
    for (let index = 0; index < 8; index++) {
      const radians = (index * Math.PI) / 4;
      flower += dot(round(9 * Math.cos(radians)), round(9 * Math.sin(radians)), 5.5, index % 2 ? C.gold : C.marigold);
    }
    return body + topped(flower + dot(0, 0, 6, C.orangeDark), C.green);
  },
  // Eight candles over the arch, and the shamash in the doorway.
  hanukkah: () =>
    arch([C.blue, C.icy, C.blue]) +
    [193, 215, 237, 259, 281, 303, 325, 347].map((degrees) => flame(...point(degrees, 46), 1)).join("") +
    shaft(C.icy) +
    flame(64, 82, 1.7),
  // Party colours, and a candle.
  birthday: () =>
    arch([C.pink, C.blue, C.gold]) +
    `<rect x="57" y="76" width="14" height="42" fill="${C.cream}"/><path d="M57 88 l14 -6 M57 100 l14 -6 M57 112 l14 -6" stroke="${C.pink}" stroke-width="4"/>` +
    flame(64, 75, 1.5),
  // A snowflake.
  decemberSolstice: () =>
    arch([C.night, C.blue, C.icy]) +
    topped(
      [0, 60, 120, 180, 240, 300]
        .map(
          (degrees) =>
            `<path d="M0 0 V-16 M0 -9 l-5 -5 M0 -9 l5 -5" stroke="${C.icy}" stroke-width="3.2" stroke-linecap="round" fill="none" transform="rotate(${degrees})"/>`,
        )
        .join(""),
      C.icy,
    ),
  // Holly with its berries, a red bow on top, and a star in the doorway.
  christmas: () => {
    let body = arch([C.greenDark, C.green, C.red]);
    for (const degrees of [183, 206, 229, 311, 334, 357]) body += dot(...point(degrees), 4.5, C.red);
    return (
      body +
      `<g fill="${C.red}" stroke="${C.outline}" stroke-width="1.6" stroke-linejoin="round"><path d="M62 12 L51 32 L58 30 L62 35 L66 14Z"/><path d="M66 12 L77 32 L70 30 L66 35 L62 14Z"/><path d="M64 10 C50 -6 36 0 39 11 C42 20 54 18 64 10Z"/><path d="M64 10 C78 -6 92 0 89 11 C86 20 74 18 64 10Z"/><circle cx="64" cy="10" r="6"/></g>` +
      topped(star(0, 1, 17, C.gold), C.greenDark)
    );
  },
};

const plain = () => arch([STRIPES[0].color, STRIPES[1].color, STRIPES[2].color]) + stick();

/** The mark's drawing for `day`, or the plain mark, without its <svg>. */
export function markBody(day: FestiveDay | null): string {
  return day ? MARKS[day]() : plain();
}

// SVG's own defaults, for what the drawing doesn't set: a page's rules for its icons (Nostalgia Server outlines every
// <svg> in currentColor, with round caps) reach an inline SVG's shapes through inheritance, and these come first.
const DEFAULTS = 'fill="#000" stroke="none" stroke-width="1" stroke-linecap="butt" stroke-linejoin="miter"';

/** The mark as an inline <svg> `size` pixels square, for a page; April Fools' is turned by its stylesheet. */
export function markSvg(day: FestiveDay | null, size: number): string {
  const turned = day === "aprilFools" ? " festive-mark--turned" : "";
  return `<svg class="festive-mark${turned}" viewBox="0 0 128 128" width="${size}" height="${size}" aria-hidden="true" focusable="false"><g ${DEFAULTS}>${markBody(day)}</g></svg>`;
}

/** The mark as an SVG file, for a tab icon: all of it in view, and April Fools' turned in the drawing itself. */
export function faviconSvg(day: FestiveDay | null): string {
  const box = day && day !== "aprilFools" ? FAVICON_BOX : "0 0 128 128";
  const body = day === "aprilFools" ? `<g transform="rotate(180 64 64)">${markBody(day)}</g>` : markBody(day);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>`;
}

/** The tab icon for `day` as a data: URL, for a <link rel="icon">. */
export function faviconHref(day: FestiveDay | null): string {
  return `data:image/svg+xml,${encodeURIComponent(faviconSvg(day))}`;
}
