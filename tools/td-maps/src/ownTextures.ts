// Our own textures for what the game has none of: the creatures' portal, the crystal the players defend, and glowing
// signs. Drawn here pixel by pixel, packed in a WAD for the compiler, and carried inside the map.
import { type CrystalLook, PUDDLE_SHAPES } from "@nostalgia/protocol/towerDefence";
import { streetPictures } from "./photoTextures.ts";
import { random } from "./solids.ts";
import { toonPictures } from "./toonTextures.ts";

export type Picture = {
  name: string;
  width: number;
  height: number;
  /** A pixel's colour; none where the texture is see-through. */
  at: (x: number, y: number) => Colour | undefined;
};
export type Colour = readonly [red: number, green: number, blue: number];

export const OWN_WAD = "td_own.wad";
export const PORTAL = { name: "+0TD_PORTAL", size: 128, frames: 10 } as const;
/** The same whirl in green, small: a gate players go through (looks/xen.ts). */
export const GATE = { name: "+0TD_GATE", size: 64, frames: 5 } as const;
/** What the crystal is made of: whole, and then worse with each look (crystal.ts); in pieces it is as dark as before. */
export const crystalTexture = (look: CrystalLook): string => `TD_CRYSTAL${look ? Math.min(look, 3) : ""}`;
export const GLOW = { violet: "~TD_VIOLET", green: "~TD_GREEN", warm: "~TD_WARM" } as const;

const mix = (a: Colour, b: Colour, part: number): Colour =>
  [0, 1, 2].map((i) => a[i]! + (b[i]! - a[i]!) * Math.min(1, Math.max(0, part))) as unknown as Colour;

/** A whirl of violet light, black at the rim, where the game adds nothing. Its arms turn once over the frames. */
function portal(frame: number, { name, size, frames }: typeof PORTAL | typeof GATE = PORTAL): Picture {
  const [dark, light, bloom]: readonly Colour[] =
    name === GATE.name
      ? [
          [0, 62, 44],
          [40, 232, 150],
          [226, 255, 242],
        ]
      : [
          [46, 6, 96],
          [176, 60, 255],
          [255, 226, 255],
        ];
  return {
    name: name.replace("0", String(frame)),
    width: size,
    height: size,
    at: (x, y) => {
      const [dx, dy] = [(x + 0.5) / size - 0.5, (y + 0.5) / size - 0.5];
      const far = Math.hypot(dx, dy) * 2;
      const turn = Math.atan2(dy, dx) / (2 * Math.PI);
      const time = frame / frames;
      // Three arms, so a third of a turn brings the first picture back.
      const arm = 0.5 + 0.5 * Math.sin(2 * Math.PI * (3 * turn + 2.6 * far ** 0.7 - time));
      const wisp = 0.5 + 0.5 * Math.sin(2 * Math.PI * (5 * turn - 3.4 * far + time));
      const bright = (0.25 + 0.75 * arm ** 1.6) * (0.65 + 0.35 * wisp);
      const core = Math.max(0, 1 - far * 2.6) ** 1.5;
      const rim = Math.min(1, Math.max(0, (1.02 - far) * 5));
      const colour = mix(mix(dark!, light!, bright), bloom!, bright ** 4 * 0.55 + core);
      return mix([0, 0, 0], colour, rim * (0.35 + 0.65 * bright + core));
    },
  };
}

const CRACKED = 128;

/** Cracks: lines that wander across a square texture and fork, and go on at its other side. 2 where one is, 1 beside it. */
function cracks(count: number, seed: number): Uint8Array {
  const roll = random(seed);
  const on = new Uint8Array(CRACKED * CRACKED);
  const mark = (x: number, y: number, value: number) => {
    const at = (((y % CRACKED) + CRACKED) % CRACKED) * CRACKED + (((x % CRACKED) + CRACKED) % CRACKED);
    on[at] = Math.max(on[at]!, value);
  };
  const walk = (x: number, y: number, way: number, steps: number): void => {
    for (let i = 0; i < steps; i++) {
      if (i % 7 === 0) way += roll.between(-0.9, 0.9);
      x += Math.cos(way);
      y += Math.sin(way);
      const [px, py] = [Math.round(x), Math.round(y)];
      for (const [dx, dy] of [
        [0, 0],
        [1, 0],
        [0, 1],
      ] as const)
        mark(px + dx, py + dy, 2);
      for (const [dx, dy] of [
        [-1, 0],
        [2, 0],
        [0, -1],
        [0, 2],
      ] as const)
        mark(px + dx, py + dy, 1);
      if (steps > 24 && roll() < 0.05) walk(x, y, way + roll.of([-1, 1]) * roll.between(0.6, 1.3), steps / 2);
    }
  };
  for (let i = 0; i < count; i++)
    walk(roll.between(0, CRACKED), roll.between(0, CRACKED), roll.between(0, 2 * Math.PI), 70);
  return on;
}

/** Facets: bands of pale and deep green meeting at slants. The fewer lives, the more cracks, and the less light in it. */
function crystal(look: CrystalLook): Picture {
  const size = look ? CRACKED : 64;
  const lines = look ? cracks([0, 3, 7, 12][look]!, look * 97) : undefined;
  const dim = [0, 0.14, 0.42, 0.68][look]!;
  const dead: Colour = [26, 44, 48];
  return {
    name: crystalTexture(look),
    width: size,
    height: size,
    at: (x, y) => {
      const facet = (((x * 2 + y) >> 4) * 37 + ((x * 2 - y + 128) >> 4) * 61) % 7;
      const edge = (x * 2 + y) % 16 < 2 || (x * 2 - y + 128) % 16 < 2;
      const colour: Colour = edge ? [205, 255, 236] : mix([16, 150, 110], [110, 250, 200], facet / 6);
      const line = lines?.[y * size + x] ?? 0;
      if (line === 2) return mix([8, 40, 34], dead, dim);
      return mix(line ? mix(colour, [240, 255, 250], 0.7) : colour, dead, dim);
    },
  };
}

export const LADDER = "{TD_LADDER";
export const FROND = { t: "{TD_FROND", size: [64, 128] } as const;
export const LEAVES = { t: "{TD_LEAVES", size: [128, 128] } as const;

/** Two posts and the rungs between them. */
const ladder: Picture = {
  name: LADDER,
  width: 32,
  height: 32,
  at: (x, y) => {
    const post = x < 4 || x > 27;
    const rung = y % 16 > 4 && y % 16 < 9;
    if (!post && !rung) return undefined;
    const grain = ((x * 7 + y * 13) % 5) / 12;
    const lit = post ? (x % 28 === 0 ? 0.35 : x % 28 === 3 ? -0.25 : 0) : y % 16 === 5 ? 0.35 : y % 16 === 8 ? -0.3 : 0;
    return mix([112, 78, 44], lit + grain > 0 ? [196, 150, 96] : [40, 24, 12], Math.abs(lit + grain));
  },
};

export const RUNNER = { t: "TD_RUNNER", size: 256 } as const;
export const BANNER = { t: "TD_BANNER", size: [64, 128] } as const;
export const GLASS = { t: "~TD_GLASS", size: [64, 128] } as const;

/** Threads: a little lighter and darker, the same each time. */
const thread = (x: number, y: number) => (Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) * 0.16 - 0.08;
const woven = (colour: Colour, x: number, y: number): Colour => {
  const by = 1 + thread(x, y) + (y % 2 ? 0.03 : -0.03);
  return colour.map((value) => Math.min(255, Math.max(0, value * by))) as unknown as Colour;
};

/** A red carpet with gold borders that runs on from top to bottom, a row of diamonds down its middle. */
const runner: Picture = {
  name: RUNNER.t,
  width: RUNNER.size,
  height: RUNNER.size,
  at: (x, y) => {
    const side = Math.min(x, 255 - x);
    const red: Colour = [92, 17, 21];
    const dark: Colour = [58, 11, 16];
    const gold: Colour = [150, 114, 54];
    const pick = () => {
      if (side < 5) return dark;
      if (side < 11 || (side > 33 && side < 37)) return gold;
      // Between the two gold lines, small diamonds.
      if (side < 34) return Math.abs(side - 22) + Math.abs((y % 32) - 15.5) < 8 ? gold : dark;
      const [dx, dy] = [Math.abs(x - 127.5), Math.abs((y % 128) - 63.5)];
      const far = dx * 0.9 + dy;
      // Down the middle, diamonds that are only a shade darker, each with a small gold one in it.
      if (far < 8) return gold;
      return (far > 14 && far < 40) || Math.abs(dx - 62) + Math.abs(((y + 64) % 128) - 63.5) < 12 ? dark : red;
    };
    return woven(pick(), x, y);
  },
};

/** A long banner: a white tower on crimson and blue, with a gold edge. */
const banner: Picture = {
  name: BANNER.t,
  width: BANNER.size[0],
  height: BANNER.size[1],
  at: (x, y) => {
    const gold: Colour = [206, 160, 70];
    if (x < 3 || x > 60 || y < 3 || y > 124) return woven(gold, x, y);
    const [dx, up] = [Math.abs(x - 31.5), 92 - y];
    // The tower: a broad foot, a shaft, three battlements and a door.
    const door = dx < 4.5 && up < 12 + Math.sqrt(Math.max(0, 20 - dx * dx));
    const shaft = up >= 0 && up < 34 && dx < 11 + Math.max(0, 5 - up);
    const head = up >= 34 && up < 42 && dx < 15;
    const teeth = up >= 42 && up < 49 && (dx < 3.5 || (dx > 8 && dx < 15));
    if ((shaft && !door) || head || teeth) return woven([226, 218, 198], x, y);
    return woven(x < 32 ? [132, 22, 28] : [30, 46, 104], x, y);
  },
};

/** Stained glass: coloured panes in lead, around a green crystal, as the chapel keeps one. */
const glass: Picture = {
  name: GLASS.t,
  width: GLASS.size[0],
  height: GLASS.size[1],
  at: (x, y) => {
    const [dx, dy] = [x - 31.5, y - 60];
    const gem = Math.abs(dx) / 13 + Math.abs(dy) / 27;
    const panes: readonly Colour[] = [
      [176, 34, 44],
      [34, 74, 176],
      [214, 156, 44],
      [96, 46, 150],
      [40, 120, 160],
    ];
    const ring = Math.hypot(dx, dy * 0.8);
    const turn = Math.floor(((Math.atan2(dy * 0.8, dx) / (2 * Math.PI) + 1) % 1) * 10);
    const lead =
      Math.abs((((Math.atan2(dy * 0.8, dx) / (2 * Math.PI) + 1) * 10) % 1) - 0.5) > 0.5 - 0.22 / (1 + ring / 9);
    const edge = x < 2 || x > 61 || y < 2 || y > 125;
    if (edge || Math.abs(gem - 1) < 0.1 || (gem > 1 && lead) || Math.abs(ring - 30) < 1.2 || Math.abs(ring - 46) < 1.2)
      return [16, 14, 16];
    const light = 0.82 + 0.18 * Math.sin(x * 0.4 + y * 0.23);
    if (gem < 1) return mix([20, 130, 90], [150, 255, 210], (dx + 13) / 26);
    const colour = panes[(turn + (ring < 30 ? 0 : ring < 46 ? 2 : 3)) % panes.length]!;
    return colour.map((value) => value * light) as unknown as Colour;
  },
};

/** A palm's leaf, from its stem at the top to its tip. */
const frond: Picture = {
  name: FROND.t,
  width: FROND.size[0],
  height: FROND.size[1],
  at: (x, y) => {
    const [side, far] = [Math.abs(x - 31.5), y / 127];
    if (side < 1.6) return mix([150, 140, 70], [96, 120, 40], far);
    const reach = 31 * Math.sin(Math.PI * (0.12 + far * 0.86)) ** 0.7;
    // Leaflets point outwards and down, with gaps that open towards their ends.
    const along = (y - side * 0.75) / 5.2;
    const gap = Math.abs((((along % 1) + 1) % 1) - 0.5) * 2;
    if (side > reach || gap < 0.18 + 0.5 * (side / 31) ** 1.5) return undefined;
    return mix([52, 92, 26], [132, 168, 62], gap * 0.7 + (side / 31) * 0.3);
  },
};

/** A mass of leaves, ragged at its edge: dark between them, and lighter towards the top. */
const leaves: Picture = {
  name: LEAVES.t,
  width: LEAVES.size[0],
  height: LEAVES.size[1],
  at: (x, y) => {
    // Each leaf is an oval around a point of a loose grid, and the nearest one is on top.
    const near = { far: 9, leaf: 0 };
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const [c, r] = [Math.floor(x / 9) + i, Math.floor(y / 9) + j];
        const roll = Math.abs(Math.sin(c * 91.7 + r * 47.3) * 9871.3) % 1;
        const [cx, cy] = [(c + 0.2 + roll * 0.6) * 9, (r + 0.2 + ((roll * 7) % 1) * 0.6) * 9];
        const turn = roll * 6.28;
        const [a, b] = [
          (x - cx) * Math.cos(turn) + (y - cy) * Math.sin(turn),
          (y - cy) * Math.cos(turn) - (x - cx) * Math.sin(turn),
        ];
        const far = Math.hypot(a / 8, b / 4.4);
        if (far < near.far) Object.assign(near, { far, leaf: roll });
      }
    const [dx, dy] = [(x - 63.5) / 63.5, (y - 63.5) / 63.5];
    const edge = Math.hypot(dx, dy) + 0.13 * Math.sin(Math.atan2(dy, dx) * 7 + 1) + near.leaf * 0.16;
    if (edge > 0.98 || near.far > 1.25) return edge > 0.7 || near.far > 1.6 ? undefined : [18, 34, 12];
    const light = (1 - near.far) * 0.45 + near.leaf * 0.3 + (1 - y / 128) * 0.4;
    return mix([26, 54, 16], [124, 164, 58], light);
  },
};

/** What our own turrets are made of (turrets.ts): steel with a seam and rivets, dark gunmetal, copper wire and red paint. */
export const METAL = { steel: "TD_STEEL", dark: "TD_GUNMETAL", copper: "TD_COPPER", red: "TD_REDTANK" } as const;
const METALS: readonly Picture[] = (
  [
    [METAL.steel, [126, 136, 146], 12],
    [METAL.dark, [58, 66, 76], 9],
    [METAL.copper, [196, 108, 66], 10],
    [METAL.red, [172, 52, 40], 9],
  ] as const
).map(([name, colour, grain]) => ({
  name,
  width: 32,
  height: 32,
  at: (x, y) => {
    const noise = Math.sin(x * 12.9898 + y * 0.7) * 43758.5453;
    const brushed = (noise - Math.floor(noise) - 0.5) * grain;
    // Wire is wound around; plates have a dark seam with light beside it, and a rivet in each corner.
    const wound = name === METAL.copper ? Math.sin((y / 32) * Math.PI * 16) * 34 : 0;
    const edge = name === METAL.copper ? 9 : Math.min(x, y, 31 - x, 31 - y);
    const rivet =
      name === METAL.steel || name === METAL.dark ? Math.hypot(Math.abs(x - 15.5) - 11, Math.abs(y - 15.5) - 11) : 9;
    const light =
      brushed +
      wound +
      (edge === 0 ? -34 : edge === 1 ? 20 : 0) +
      (rivet < 1.8 ? 30 : rivet < 2.8 ? -24 : 0) +
      (16 - y) * 0.7;
    return colour.map((value) => Math.min(255, Math.max(0, value + light))) as unknown as Colour;
  },
}));

/** A puddle's colours: the wet ground around it, the water where it is deep, and the sky in it. */
type Water = { wet: Colour; deep: Colour; sky: Colour };
const WATERS = {
  SAND: { wet: [126, 88, 48], deep: [66, 78, 80], sky: [158, 196, 228] },
  STONE: { wet: [70, 68, 66], deep: [44, 54, 62], sky: [134, 152, 168] },
  ROAD: { wet: [84, 90, 116], deep: [70, 140, 214], sky: [170, 220, 250] },
  MUD: { wet: [84, 66, 40], deep: [52, 70, 58], sky: [150, 186, 190] },
} satisfies Record<string, Water>;
export type PuddleWater = keyof typeof WATERS;
/** The picture of a puddle of `cols` by `rows` squares: its name has to start with "{" to be see-through around it. */
export const puddleTexture = (water: PuddleWater, [cols, rows]: readonly [number, number]) =>
  `{TD_${water}${cols}${rows}`;

/** A puddle from above: water with a ragged shore, and the ground around it wet, more and more broken up outwards. */
function puddle(water: PuddleWater, shape: readonly [number, number]): Picture {
  const { wet, deep, sky } = WATERS[water] as Water;
  const [width, height] = [shape[0] * 64, shape[1] * 64];
  const noise = (x: number, y: number) => {
    const value = Math.sin(x * 127.1 + y * 311.7 + shape[0] * 7) * 43758.5453;
    return value - Math.floor(value);
  };
  return {
    name: puddleTexture(water, shape),
    width,
    height,
    at: (x, y) => {
      const [dx, dy] = [((x + 0.5) / width - 0.5) * 2, ((y + 0.5) / height - 0.5) * 2];
      const turn = Math.atan2(dy, dx);
      // The shore swings in and out, a few times around.
      const shore = 0.72 + 0.09 * Math.sin(3 * turn + shape[1]) + 0.06 * Math.sin(5 * turn + 2 * shape[0]);
      const far = Math.hypot(dx, dy) / shore;
      if (far > 1) {
        const rim = (far - 1) / 0.24;
        if (rim > 1 || noise(x, y) < rim ** 1.5) return undefined;
        return mix(wet, [wet[0] * 0.8, wet[1] * 0.8, wet[2] * 0.8], noise(y, x));
      }
      // The sky in it: two soft clouds across, and a pale line just inside the shore, where the light catches it.
      const cloud = 0.5 + 0.5 * Math.sin(x * 0.05 + Math.sin(y * 0.07) * 1.9 + y * 0.045);
      const depth = Math.min(1, (1 - far) * 4);
      const surface = mix(deep, sky, 0.3 + 0.7 * cloud ** 3);
      const line = Math.max(0, 1 - Math.abs(far - 0.9) * 22) * (0.5 + 0.5 * Math.sin(turn + 2.4)) * 0.7;
      return mix(mix(wet, surface, 0.25 + 0.75 * depth), [236, 244, 250], line);
    },
  };
}

const plain = (name: string, edge: Colour, middle: Colour): Picture => ({
  name,
  width: 16,
  height: 16,
  at: (x, y) => mix(middle, edge, Math.hypot(x - 7.5, y - 7.5) / 9),
});

export const ownPictures = (): Picture[] => [
  ...Array.from({ length: PORTAL.frames }, (_, i) => portal(i)),
  ...([0, 1, 2, 3] as const).map(crystal),
  ladder,
  frond,
  leaves,
  runner,
  banner,
  glass,
  ...METALS,
  ...Array.from({ length: GATE.frames }, (_, i) => portal(i, GATE)),
  ...toonPictures(),
  ...streetPictures(),
  ...(Object.keys(WATERS) as PuddleWater[]).flatMap((water) => PUDDLE_SHAPES.map((shape) => puddle(water, shape))),
  // The compiler only looks at its name. Ours, so that the game's doesn't end up in the map.
  plain("SKY", [120, 170, 220], [120, 170, 220]),
  plain(GLOW.violet, [150, 50, 255], [240, 200, 255]),
  plain(GLOW.green, [40, 220, 150], [215, 255, 240]),
  plain(GLOW.warm, [255, 170, 60], [255, 240, 200]),
];

/** A picture as the game keeps one: four sizes of 256-colour pixels, then the colours. */
function miptex({ name, width, height, at }: Picture): Buffer {
  const pixels = Array.from({ length: width * height }, (_, i) => at(i % width, Math.floor(i / width)));
  const { colours, index } = palette(pixels);
  const levels = [1, 2, 4, 8].map((step) => {
    const out = Buffer.alloc((width / step) * (height / step));
    for (let i = 0; i < out.length; i++) {
      const [x, y] = [(i % (width / step)) * step, Math.floor(i / (width / step)) * step];
      const colour = pixels[y * width + x];
      out[i] = colour ? index(colour) : 255;
    }
    return out;
  });
  const header = Buffer.alloc(40);
  header.write(name, 0, 15, "latin1");
  header.writeUInt32LE(width, 16);
  header.writeUInt32LE(height, 20);
  levels.reduce((offset, level, i) => {
    header.writeUInt32LE(offset, 24 + i * 4);
    return offset + level.length;
  }, 40);
  const count = Buffer.alloc(2);
  count.writeUInt16LE(256);
  return Buffer.concat([header, ...levels, count, colours, Buffer.alloc(2)]);
}

/** Up to 256 colours for a picture: its own, in steps coarse enough that they fit. */
function palette(pixels: readonly (Colour | undefined)[]): { colours: Buffer; index: (colour: Colour) => number } {
  for (let step = 4; ; step += 2) {
    const key = (colour: Colour) => colour.map((value) => Math.round(value / step)).join();
    const places = new Map<string, number>();
    for (const colour of pixels) if (colour && !places.has(key(colour))) places.set(key(colour), places.size);
    // The last colour is what the game leaves see-through: blue, by custom.
    if (places.size > 255) continue;
    const colours = Buffer.alloc(768);
    colours[767] = 255;
    for (const [text, i] of places)
      text.split(",").forEach((value, channel) => (colours[i * 3 + channel] = Math.min(255, Number(value) * step)));
    return { colours, index: (colour) => places.get(key(colour)) ?? 0 };
  }
}

export function ownWad(): Buffer {
  const pictures = ownPictures();
  const lumps = pictures.map(miptex);
  const folder = Buffer.alloc(32 * lumps.length);
  let offset = 12;
  lumps.forEach((lump, i) => {
    folder.writeInt32LE(offset, i * 32);
    folder.writeInt32LE(lump.length, i * 32 + 4);
    folder.writeInt32LE(lump.length, i * 32 + 8);
    folder.writeUInt8(0x43, i * 32 + 12);
    folder.write(pictures[i]!.name, i * 32 + 16, 15, "latin1");
    offset += lump.length;
  });
  const header = Buffer.alloc(12);
  header.write("WAD3", "latin1");
  header.writeInt32LE(lumps.length, 4);
  header.writeInt32LE(offset, 8);
  return Buffer.concat([header, ...lumps, folder]);
}
