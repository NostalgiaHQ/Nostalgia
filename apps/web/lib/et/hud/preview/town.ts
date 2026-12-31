// The map of the preview, drawn by us: a desert town of 240 by 150 metres. It stands where the picture out of a player's
// own files is in a match.

const GROUND =
  "M7 84C5 69 13 61 21 53c5-10 3-24 15-33C50 9 72 11 91 14c14 2 25-3 39-4 21-2 47 4 70 2 18 0 32 9 34 28 3 22 2 56-2 76-4 18-20 24-42 22-22-1-40 4-60 2-18-1-34 2-52-2-18-3-33-6-45-16C19 112 9 104 7 84z";
const BED = "M-12 124c22 6 38-1 58 3 26 5 44 3 80 0 22-2 36 8 62 4 26-4 40-2 66-10";
const ROADS = [
  "M17 93C26 90 30 84 40 79s16-3 24-4 20 5 32 7 24 0 30-2l24 0c14 0 22-3 34-3h38",
  "M66 70c2-10 6-17 10-24s14-9 26-9 18-3 26-3 14 2 24 2 22-2 34 1",
  "M150 80c2 12 4 20 12 26s20 4 28 3 12-8 14-14 6-12 8-18",
  "M186 77c0-14 1-26 2-38",
  "M64 78c-2 12 0 20 2 28s6 10 12 11",
  "M46 44c6 4 12 6 18 6",
];
const SQUARES = "M55 66l19-3 3 15-19 4zM146 72h20v14h-20zM180 70h16v13h-16z";
type House = readonly [x: number, y: number, width: number, height: number, turn: number];
const HOUSES: readonly House[] = [
  [53, 22, 13, 10, -7],
  [69, 17, 15, 11, -3],
  [87, 20, 11, 11, 4],
  [101, 19, 14, 10, 1],
  [50, 34, 11, 10, -8],
  [80, 33, 12, 8, 6],
  [94, 42, 12, 10, 3],
  [109, 43, 13, 13, 0],
  [30, 62, 12, 10, -14],
  [44, 56, 11, 12, -10],
  [57, 55, 9, 8, -5],
  [76, 53, 13, 15, 6],
  [92, 56, 13, 14, 2],
  [30, 88, 13, 11, 12],
  [46, 84, 13, 14, 8],
  [69, 84, 9, 10, 4],
  [71, 98, 14, 13, 2],
  [87, 91, 8, 9, -3],
  [89, 104, 15, 9, -2],
  [108, 101, 12, 12, 0],
  [46, 103, 14, 10, 8],
  [108, 61, 12, 6, 0],
  [137, 20, 22, 9, 0],
  [139, 43, 9, 17, 0],
  [153, 46, 22, 12, 0],
  [166, 20, 10, 10, 0],
  [139, 92, 11, 21, 0],
  [157, 86, 20, 10, 0],
  [193, 52, 11, 16, 0],
  [194, 84, 9, 10, 0],
  [208, 26, 14, 20, 0],
  [210, 92, 14, 22, 0],
  [212, 54, 14, 12, 0],
  [168, 112, 12, 8, 0],
  [200, 116, 12, 8, 0],
];
const WALLS = ["M134-6 131 20 128 44 126.5 66V75.5", "M126.5 84.5V100L128 122 131 156"];
const TOWERS = [
  [131, 20],
  [127.6, 48],
  [127, 104],
  [129, 128],
] as const;
const PITS = [
  [188, 36],
  [190, 110],
] as const;

const COLOURS = {
  rock: "#2b2216",
  ground: "#6d5a3b",
  bed: "#5b4a30",
  road: "#8b7550",
  house: "#b79f72",
  shade: "#33291a",
  wall: "#dcc793",
  water: "#4c6360",
} as const;

const stroke = (d: string, width: number, colour: string, more = ""): string =>
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" ${more}/>`;
const house = ([x, y, width, height, turn]: House): string =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" transform="rotate(${turn} ${x + width / 2} ${y + height / 2})"/>`;

const drawn = (): string => {
  const { rock, ground, bed, road, house: roof, shade, wall, water } = COLOURS;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 150" width="960" height="600">` +
    `<path fill="${rock}" d="M0 0h240v150H0z"/><path fill="${ground}" d="${GROUND}"/>` +
    stroke(BED, 13, bed) +
    ROADS.map((d) => stroke(d, 5, road, 'stroke-linecap="round"')).join("") +
    `<path fill="${road}" d="${SQUARES}"/><ellipse cx="36" cy="38" rx="8.5" ry="5.5" transform="rotate(-18 36 38)" fill="${water}"/>` +
    `<g fill="${shade}" transform="translate(1.2 1.4)">${HOUSES.map(house).join("")}</g>` +
    `<g fill="${roof}">${HOUSES.map(house).join("")}</g>` +
    PITS.map(
      ([x, y]) =>
        `<circle cx="${x}" cy="${y}" r="8" fill="${ground}" stroke="${wall}" stroke-width="2.2" stroke-dasharray="19 6"/>`,
    ).join("") +
    WALLS.map((d) => stroke(d, 5, wall)).join("") +
    stroke("M126.5 75.5v9", 3.4, wall, 'stroke-dasharray="1.8 1.2"') +
    `<g fill="${wall}">${TOWERS.map(([x, y]) => `<rect x="${x - 5}" y="${y - 5}" width="10" height="10" rx="1.5"/>`).join("")}</g></svg>`
  );
};

/** The town in metres: x from the left, y from the top. */
export const TOWN = { width: 240, height: 150 } as const;
/** As an address for a picture. */
export const townPicture = (): string => `data:image/svg+xml,${encodeURIComponent(drawn())}`;
