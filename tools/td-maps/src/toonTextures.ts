// The cartoon suburb's own textures: flat colours with dark outlines, as on a painted cel. Everything is our own drawing:
// no character, sign or picture of any show.
import type { Colour, Picture } from "./ownTextures.ts";

const INK: Colour = [34, 32, 52];
const WHITE: Colour = [250, 248, 240];
const SHADE: Colour = [212, 216, 228];

/** The colours of the four kinds of house: the boards, and the darker line under each. */
const BOARDS = {
  YELLOW: [
    [252, 214, 96],
    [226, 174, 62],
  ],
  PINK: [
    [250, 160, 186],
    [224, 118, 152],
  ],
  BLUE: [
    [126, 186, 240],
    [86, 146, 210],
  ],
  MINT: [
    [150, 224, 186],
    [104, 188, 148],
  ],
} as const satisfies Record<string, readonly [Colour, Colour]>;
export type HouseColour = keyof typeof BOARDS;
export const boards = (colour: HouseColour) => `TD_${colour}`;

/** Plain colours, each as `TD_C_<name>`. */
const PLAIN = {
  INK,
  WHITE,
  CREAM: [255, 236, 190],
  RED: [232, 74, 66],
  TEAL: [40, 168, 176],
  WOOD: [176, 112, 66],
  GREY: [150, 154, 168],
  DARK: [70, 72, 92],
  FROST: [255, 128, 182],
  DOUGH: [226, 158, 84],
} as const satisfies Record<string, Colour>;
export const flat = (name: keyof typeof PLAIN) => `TD_C_${name}`;

export const TOON = {
  road: { t: "TD_ROAD", size: 256 },
  grass: "TD_GRASS",
  leaf: "TD_LEAF",
  bark: "TD_BARK",
  roofs: ["TD_ROOF_RED", "TD_ROOF_TEAL"],
  picket: { t: "{TD_PICKET", size: [64, 64] },
  window: { t: "TD_WINDOW", fit: [64, 64] },
  door: { t: "TD_DOOR", fit: [64, 96] },
  garage: { t: "TD_GARAGE", fit: [128, 96] },
  shop: { t: "TD_SHOP", fit: [128, 96] },
  awning: { t: "TD_AWNING", size: 32 },
  cassette: { t: "TD_CASSETTE", fit: [128, 80] },
  floppy: { t: "TD_FLOPPY", fit: [128, 128] },
  screen: { t: "TD_SCREEN", fit: [128, 96] },
  arcade: { t: "TD_CABINET", fit: [64, 128] },
  donuts: { t: "TD_S_DONUTS", fit: [256, 64] },
  games: { t: "TD_S_ARCADE", fit: [256, 64] },
} as const;

/** Letters for the shops' signs, five dots wide and seven high. */
const LETTERS: Readonly<Record<string, readonly string[]>> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
};
const dotOf = (text: string, x: number, y: number): boolean => {
  const letter = LETTERS[text[Math.floor(x / 6)] ?? ""];
  return y >= 0 && y < 7 && x >= 0 && x % 6 < 5 && letter?.[y]?.[x % 6] === "1";
};

type Draw = (x: number, y: number) => Colour | undefined;
const mixed = (a: Colour, b: Colour, part: number): Colour =>
  [0, 1, 2].map((i) => a[i]! + (b[i]! - a[i]!) * part) as unknown as Colour;

/** A picture with soft edges: each pixel is the mean of nine places in it. See-through where most of them are. */
function toon(name: string, width: number, height: number, draw: Draw): Picture {
  return {
    name,
    width,
    height,
    at: (x, y) => {
      const found = [1, 3, 5]
        .flatMap((i) => [1, 3, 5].map((j) => draw(x + i / 6, y + j / 6)))
        .filter((colour) => colour !== undefined);
      if (found.length < 5) return undefined;
      return meanOf(found);
    },
  };
}
const meanOf = (all: readonly Colour[]): Colour =>
  [0, 1, 2].map((i) => all.reduce((sum, colour) => sum + colour[i]!, 0) / all.length) as unknown as Colour;

/** How far a place is outside a rounded box, or inside it where that is less than nothing. */
const boxed = (x: number, y: number, [x0, y0, x1, y1]: readonly [number, number, number, number], round = 0) => {
  const [dx, dy] = [Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2, Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2];
  return Math.hypot(Math.max(0, dx + round), Math.max(0, dy + round)) + Math.min(0, Math.max(dx, dy) + round) - round;
};
/** A shape's colour with an outline `line` wide, drawn inwards; nothing outside it. */
const inked = (far: number, line: number, colour: Colour): Colour | undefined =>
  far > 0 ? undefined : far > -line ? INK : colour;

/** The same row of numbers from 0 to 1 each time. */
const roll = (i: number) => Math.abs(Math.sin(i * 91.7 + 3.1) * 9871.3) % 1;

const house = (colour: HouseColour): Picture =>
  toon(boards(colour), 64, 32, (_, y) => (y % 16 < 1.6 ? BOARDS[colour][1] : BOARDS[colour][0]));

const roof = (name: string, light: Colour, dark: Colour): Picture =>
  toon(name, 64, 64, (x, y) => {
    // Rows of round shingles, each row half a shingle on.
    const line = Math.floor(y / 16);
    const [dx, dy] = [((x + (line % 2) * 8) % 16) - 8, (y % 16) - 7];
    const far = dy < 0 ? Math.abs(dx) - 8 : Math.hypot(dx, dy) - 8.4;
    if (far > -1.3) return dark;
    return dy < -5 ? mixed(light, dark, 0.35) : light;
  });

const road = toon(TOON.road.t, 256, 256, (x, y) => {
  const side = Math.min(x, 256 - x);
  // Pavement slabs, a kerb and a gutter on each side, then the road with a dashed line down its middle.
  if (side < 40) return y % 64 < 1.6 || side < 1.6 ? [142, 146, 162] : [194, 198, 210];
  if (side < 42) return INK;
  if (side < 47) return [224, 226, 228];
  if (side < 49) return INK;
  if (Math.abs(x - 128) < 5 && y % 64 > 12 && y % 64 < 52) return [255, 210, 60];
  // Here and there a patch of newer tar.
  const patch = Math.hypot((x - 84) / 15, (y - 170) / 10) < 1 || Math.hypot((x - 178) / 12, (y - 60) / 16) < 1;
  return patch ? [98, 102, 124] : [110, 114, 136];
});

const grass = toon(TOON.grass, 128, 128, (x, y) => {
  for (let i = 0; i < 12; i++) {
    // Tufts of three blades.
    const [cx, cy] = [10 + roll(i) * 108, 12 + roll(i + 40) * 104];
    for (const lean of [-1, 0, 1]) {
      const up = cy - y;
      if (up > 0 && up < 9 - Math.abs(lean) * 2 && Math.abs(x - cx - lean * (2 + up * 0.35)) < 1.1 - up * 0.07)
        return [62, 150, 66];
    }
  }
  return [112, 204, 90];
});

const leaf = toon(TOON.leaf, 64, 64, (x, y) => {
  // Small arcs, as a cartoonist marks leaves.
  for (let i = 0; i < 9; i++) {
    const [cx, cy] = [8 + (i % 3) * 21 + roll(i) * 8, 8 + Math.floor(i / 3) * 21 + roll(i + 20) * 8];
    const far = Math.abs(Math.hypot(x - cx, y - cy) - 5);
    if (far < 0.9 && y > cy) return [38, 128, 70];
  }
  return [72, 180, 92];
});

const picket = toon(TOON.picket.t, 64, 64, (x, y) => {
  const [dx, tip] = [Math.abs((x % 16) - 8), 6 + Math.max(0, Math.abs((x % 16) - 8) - 1) * 1.3];
  const board = Math.max(dx - 6, tip - y);
  if (board <= 0) return board > -1.5 ? INK : x % 16 < 5 ? SHADE : WHITE;
  const rail = Math.min(Math.abs(y - 24), Math.abs(y - 48)) - 4;
  return inked(rail, 1.3, SHADE);
});

const pane: Draw = (x, y) => {
  if (boxed(x, y, [0, 0, 64, 64]) > -1.8) return INK;
  if (boxed(x, y, [7, 7, 57, 57]) > 0) return WHITE;
  if (boxed(x, y, [7, 7, 57, 57]) > -1.6) return INK;
  const bar = Math.min(Math.abs(x - 32), Math.abs(y - 32));
  if (bar < 2.2) return WHITE;
  if (bar < 3.6) return INK;
  // Curtains at the top corners, and two slanted lights on the glass.
  const curtain = Math.min(x - 8, 56 - x) + (y - 8) * 0.5;
  if (curtain < 14) return curtain > 12.6 ? INK : [255, 244, 214];
  const glint = (x + y) % 64;
  return (glint > 2 && glint < 8) || (glint > 11 && glint < 14) ? [214, 242, 255] : [120, 200, 244];
};

const door = toon(TOON.door.t, 64, 96, (x, y) => {
  if (boxed(x, y, [0, 0, 64, 96]) > -2) return INK;
  if (Math.hypot(x - 54, y - 52) < 4) return Math.hypot(x - 54, y - 52) > 2.6 ? INK : [255, 214, 80];
  const light = Math.hypot(x - 32, y - 24);
  if (light < 15) return light > 13.2 || Math.abs(x - 32) < 1 || Math.abs(y - 24) < 1 ? INK : [255, 236, 150];
  for (const panel of [
    [10, 48, 28, 86],
    [36, 62, 54, 86],
  ] as const) {
    const far = boxed(x, y, panel, 3);
    if (far < 0) return far > -1.5 ? INK : [214, 60, 58];
  }
  return [238, 84, 72];
});

const garage = toon(TOON.garage.t, 128, 96, (x, y) => {
  if (boxed(x, y, [0, 0, 128, 96]) > -2) return INK;
  if (y % 24 < 1.6) return INK;
  const far = boxed(x % 32, y % 24, [5, 6, 27, 19], 2);
  if (y < 24) return far < 0 ? (far > -1.5 ? INK : [120, 200, 244]) : WHITE;
  return far < 0 ? (far > -1.2 ? [170, 176, 196] : SHADE) : WHITE;
});

const shop = toon(TOON.shop.t, 128, 96, (x, y) => {
  if (boxed(x, y, [0, 0, 128, 96]) > -2) return INK;
  const far = boxed(x, y, [7, 7, 121, 88], 3);
  if (far > 0) return [40, 168, 176];
  if (far > -1.8) return INK;
  // Three shelves of round things, big and bright enough to read from across the street.
  if (Math.abs(y - 47) < 2 || Math.abs(y - 84) < 2) return [176, 112, 66];
  for (let i = 0; i < 8; i++) {
    const [cx, cy] = [22 + (i % 4) * 28, i < 4 ? 35 : 72];
    const d = Math.hypot(x - cx, y - cy);
    if (d < 10.5)
      return d > 9 || (d < 4.4 && d > 3)
        ? INK
        : d < 3
          ? [255, 236, 190]
          : ([
              [255, 128, 182],
              [140, 84, 52],
              [255, 214, 80],
              [150, 224, 186],
            ][(i * 3) % 4] as unknown as Colour);
  }
  return (x + y) % 64 < 6 ? [255, 250, 226] : [255, 236, 190];
});

const awning = toon(TOON.awning.t, 32, 32, (x) =>
  Math.abs((x % 16) - 8) > 7.2 ? INK : x < 16 ? [238, 84, 72] : WHITE,
);

/** A tape's front: its label with two reels behind a window. */
const cassette = toon(TOON.cassette.t, 128, 80, (x, y) => {
  if (boxed(x, y, [0, 0, 128, 80]) > -2.4) return INK;
  const foot = y > 62 && Math.abs(x - 64) < 34 + (y - 62) * 0.5;
  if (foot) return Math.abs(x - 64) > 32 + (y - 62) * 0.5 || y < 64 ? INK : [96, 100, 124];
  for (const [cx, cy] of [
    [7, 7],
    [121, 7],
    [7, 73],
    [121, 73],
  ] as const)
    if (Math.hypot(x - cx, y - cy) < 2.4) return INK;
  const label = boxed(x, y, [12, 9, 116, 57], 4);
  if (label > 0) return [70, 74, 98];
  if (label > -1.8) return INK;
  for (const cx of [43, 85]) {
    const d = Math.hypot(x - cx, y - 37);
    if (d < 9.5) {
      const tooth = ((Math.atan2(y - 37, x - cx) / Math.PI) * 3 + 6) % 1;
      return d > 8 || (d > 3.6 && tooth < 0.34) ? INK : WHITE;
    }
  }
  const window = boxed(x, y, [30, 26, 98, 48], 9);
  if (window < 0) return window > -1.6 ? INK : [120, 84, 70];
  if (y < 22) return Math.abs(y - 17) < 0.8 && x > 20 && x < 108 ? [150, 154, 168] : WHITE;
  // The stripes every tape of its time had.
  return ([
    [255, 176, 60],
    [238, 84, 72],
    [176, 86, 196],
    [60, 130, 220],
  ][Math.min(3, Math.floor((y - 22) / 9))] ?? WHITE) as Colour;
});

const floppy = toon(TOON.floppy.t, 128, 128, (x, y) => {
  // A corner cut off at the top right.
  const far = Math.max(boxed(x, y, [0, 0, 128, 128], 4), (x - 128 + (16 - y)) * 0.7);
  if (far > -2.6) return INK;
  const shutter = boxed(x, y, [34, -4, 98, 46], 3);
  if (shutter < 0) {
    const slot = boxed(x, y, [72, 6, 88, 38], 2);
    return shutter > -2 ? INK : slot < 0 ? (slot > -1.6 ? INK : [58, 92, 190]) : SHADE;
  }
  const label = boxed(x, y, [18, 62, 110, 134], 4);
  if (label < 0) {
    if (label > -2) return INK;
    if (y < 76) return [238, 84, 72];
    return y % 14 < 1.4 && x > 26 && x < 102 ? [150, 154, 168] : WHITE;
  }
  return [72, 116, 226];
});

/** An old monitor's green picture: a smiling face made of letters' dots, and a prompt under it. */
const screen = toon(TOON.screen.t, 128, 96, (x, y) => {
  const far = boxed(x, y, [0, 0, 128, 96], 12);
  if (far > -3) return INK;
  const FACE = ["0100010", "0100010", "0100010", "0000000", "1000001", "0100010", "0011100"];
  const [c, r] = [Math.floor((x - 36) / 8), Math.floor((y - 16) / 8)];
  const on = (x - 36) % 8 < 7 && (y - 16) % 8 < 7 && FACE[r]?.[c] === "1";
  const prompt = y > 78 && y < 85 && ((x > 16 && x < 22) || (x > 26 && x < 38));
  if (on || prompt) return [150, 255, 170];
  return y % 4 < 1 ? [10, 46, 38] : [14, 62, 50];
});

const cabinet = toon(TOON.arcade.t, 64, 128, (x, y) => {
  if (boxed(x, y, [0, 0, 64, 128]) > -2) return INK;
  if (y < 20) return y > 18.4 ? INK : Math.hypot(((x + 4) % 12) - 6, y - 10) < 3.4 ? [255, 250, 200] : [255, 176, 60];
  const glass = boxed(x, y, [8, 26, 56, 66], 4);
  if (glass < 0) {
    if (glass > -1.8) return INK;
    // A ship of ours under falling stars.
    const ship = y > 52 && y < 60 && Math.abs(x - 32) < (y - 50) * 0.7;
    const star = [0, 1, 2, 3, 4].some((i) => Math.hypot(x - (14 + i * 9), y - (33 + ((i * 7) % 13))) < 1.7);
    return ship ? [255, 214, 80] : star ? [255, 128, 182] : [30, 26, 70];
  }
  if (y > 72 && y < 88) {
    if (y < 73.6 || y > 86.4) return INK;
    if (Math.hypot(x - 18, y - 79) < 4.4) return Math.hypot(x - 18, y - 79) > 3 ? INK : [238, 84, 72];
    for (const cx of [36, 48])
      if (Math.hypot(x - cx, y - 80) < 3.6) return Math.hypot(x - cx, y - 80) > 2.4 ? INK : [150, 224, 186];
    return [96, 100, 124];
  }
  const slot = boxed(x, y, [22, 100, 42, 116], 2);
  return slot < 0 ? (slot > -1.5 ? INK : [70, 74, 98]) : [140, 86, 204];
});

/** A shop's name in dots, with a shadow behind it. */
const sign = (name: string, text: string, back: Colour, front: Colour): Picture =>
  toon(name, 256, 64, (x, y) => {
    const far = boxed(x, y, [0, 0, 256, 64], 10);
    if (far > -2.4) return INK;
    if (far > -7) return WHITE;
    if (far > -9) return INK;
    const dot = 5.6;
    const left = (256 - (text.length * 6 - 1) * dot) / 2;
    const lit = (dx: number) => dotOf(text, Math.floor((x - left - dx) / dot), Math.floor((y - 12.5 - dx) / dot));
    return lit(0) ? front : lit(2.6) ? INK : back;
  });

export const toonPictures = (): Picture[] => [
  ...(Object.keys(BOARDS) as HouseColour[]).map(house),
  ...Object.entries(PLAIN).map(([name, colour]) => toon(`TD_C_${name}`, 16, 16, () => colour)),
  roof(TOON.roofs[0], [240, 110, 84], [186, 62, 58]),
  roof(TOON.roofs[1], [86, 168, 190], [44, 112, 142]),
  road,
  grass,
  leaf,
  toon(TOON.bark, 32, 64, (x, y) =>
    Math.abs((x % 16) - 8 + Math.sin(y * 0.2) * 1.5) < 0.9 ? [122, 74, 44] : [164, 106, 64],
  ),
  picket,
  toon(TOON.window.t, 64, 64, pane),
  door,
  garage,
  shop,
  awning,
  cassette,
  floppy,
  screen,
  cabinet,
  sign(TOON.donuts.t, "DONUTS", [255, 128, 182], [255, 250, 226]),
  sign(TOON.games.t, "ARCADE", [70, 52, 150], [255, 226, 90]),
];
