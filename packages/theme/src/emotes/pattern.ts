// The background of the dark and light themes (design/theme-backgrounds.html, 6 Game symbols): a mode's character and its
// named pictures as line drawings, in a tile that repeats. The page paints it as a mask, in the mode's accent
// (scss/glass/_mixins.scss, `symbols`), so one tile does for both themes.
import { drawingOf, pathOf } from "./art.ts";
import { type EmoteMode, type EmoteName, NAMED } from "./codes.ts";
import type { Drawing, Shape } from "./draw.ts";
import { HEAD_ART } from "./heads.ts";

/** A tile's width and height, in its own units. The page shows it at 400 pixels (scss/glass/_mixins.scss). */
const TILE = 440;
/** How much larger than its 32 by 32 box a picture is drawn, and its lines' width in that box. */
const SCALE = 2.15;
const LINE = 1;

/** The rows of a tile. A picture on the left edge is drawn on the right one too, so the next tile completes it. */
const ROWS: readonly { y: number; at: readonly number[] }[] = [
  { y: 55, at: [73, 220, 367] },
  { y: 165, at: [0, 147, 293] },
  { y: 275, at: [73, 220, 367] },
  { y: 385, at: [0, 147, 293] },
];
/** Degrees each picture leans, in turn. */
const TURNS = [-14, 10, -6, 16, -20, 8, 12, -10, 18, -8, 6, -16];

/** A page about no one mode, as the sign-in is: something from each game. */
const MIXED: readonly (readonly [EmoteMode, EmoteName])[] = [
  ["classic", "bomb"],
  ["q3ffa", "rocket"],
  ["war3", "sword"],
  ["hlffa", "crowbar"],
  ["zombie", "brains"],
];

/** The pictures of a tile: the mode's character, then its named ones. */
const picturesOf = (mode: EmoteMode | undefined): readonly Drawing[] =>
  mode
    ? [HEAD_ART[mode], ...NAMED[mode].map((name) => drawingOf(mode, name))]
    : MIXED.map(([from, name]) => drawingOf(from, name));

/** A shape as a line: white is painted, and black hides the lines of the shapes under it. */
const outline = ({ d, fill, width = 0, turn }: Shape): Shape => ({
  d,
  ...(fill && { fill: "#000" }),
  stroke: "#fff",
  width: fill ? LINE : Math.min(Math.max(width, LINE), 1.3),
  ...(turn && { turn }),
});

const path = (shape: Shape): string =>
  `<path ${Object.entries(pathOf(outline(shape)))
    .map(([name, value]) => `${name}="${value}"`)
    .join(" ")}/>`;

/** A tile of the mode's pictures, or of every game's without a mode, as an SVG picture that is clear but for the lines. */
export function symbolTile(mode?: EmoteMode): string {
  const pictures = picturesOf(mode).map((drawing) => drawing.map(path).join(""));
  const spots = ROWS.flatMap(({ y, at }) => at.map((x) => ({ x, y })));
  // A step that comes by every picture: three would miss most of nine.
  const step = pictures.length % 3 === 0 ? 4 : 3;
  const drawn = spots.flatMap(({ x, y }, i) => {
    // A step on, and one more after each round: no picture stands beside or right under itself.
    const picture = pictures[(i * step + Math.floor(i / pictures.length)) % pictures.length];
    return (x === 0 ? [0, TILE] : [x]).map(
      (left) =>
        `<g transform="translate(${left} ${y}) rotate(${TURNS[i % TURNS.length]}) scale(${SCALE}) translate(-16 -16)">${picture}</g>`,
    );
  });
  const size = `width="${TILE}" height="${TILE}"`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" ${size} viewBox="0 0 ${TILE} ${TILE}">` +
    `<mask id="lines" maskUnits="userSpaceOnUse" x="0" y="0" ${size}>` +
    `<g stroke-linejoin="round" stroke-linecap="round">${drawn.join("")}</g></mask>` +
    `<rect ${size} mask="url(#lines)"/></svg>`
  );
}

/** The tile as the `--symbols` property takes it. */
export const symbolMask = (mode?: EmoteMode): string =>
  `url("data:image/svg+xml,${encodeURIComponent(symbolTile(mode))}")`;
