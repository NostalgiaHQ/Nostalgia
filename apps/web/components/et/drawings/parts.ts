// What our drawings are made of: paths in the text's colour, some of them lines. The same drawing is shown as an SVG
// (Drawing.tsx) and put on a canvas (trace), as the round map does with each picture of the game.

/** How a part lies in its drawing, as an SVG's matrix(a b c d e f). */
export type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];

export interface Part {
  d: string;
  /** A line of this width; without it the path is filled, and a path inside another cuts a hole. */
  width?: number;
  cap?: "round" | "butt";
  matrix?: Matrix;
}
export type Drawing = readonly Part[];

export const solid = (d: string): Part => ({ d });
export const line = (d: string, width = 2, cap: "round" | "butt" = "round"): Part => ({ d, width, cap });
export const dot = (x: number, y: number, r: number): Part =>
  solid(`M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`);

const times = ([a, b, c, d, e, f]: Matrix, [A, B, C, D, E, F]: Matrix): Matrix => [
  a * A + c * B,
  b * A + d * B,
  a * C + c * D,
  b * C + d * D,
  a * E + c * F + e,
  b * E + d * F + f,
];
export const placed = (matrix: Matrix, parts: Drawing): Part[] =>
  parts.map((part) => ({ ...part, matrix: part.matrix ? times(matrix, part.matrix) : matrix }));

const short = (n: number) => Math.round(n * 1e4) / 1e4;
/** Turned with the clock around a place, the middle of a sign without one, and made larger or smaller from there. */
export function turned(
  degrees: number,
  parts: Drawing,
  scale = 1,
  [x, y]: readonly [number, number] = [12, 12],
): Part[] {
  const angle = (degrees * Math.PI) / 180;
  const [cos, sin] = [short(Math.cos(angle) * scale), short(Math.sin(angle) * scale)];
  return placed([cos, sin, -sin, cos, short(x - cos * x + sin * y), short(y - sin * x - cos * y)], parts);
}

type Pen = Pick<
  CanvasRenderingContext2D,
  "save" | "restore" | "transform" | "fill" | "stroke" | "lineWidth" | "lineCap" | "lineJoin"
>;
const paths = new Map<string, Path2D>();
/** A path is read out of its text once. */
function pathOf(d: string): Path2D {
  let path = paths.get(d);
  if (!path) paths.set(d, (path = new Path2D(d)));
  return path;
}
/** Puts a drawing on a canvas, in the fill and stroke colours that are set. */
export function trace(pen: Pen, parts: Drawing): void {
  for (const { d, width, cap = "round", matrix } of parts) {
    pen.save();
    if (matrix) pen.transform(...matrix);
    if (width === undefined) {
      pen.fill(pathOf(d), "evenodd");
    } else {
      pen.lineWidth = width;
      pen.lineCap = cap;
      pen.lineJoin = "round";
      pen.stroke(pathOf(d));
    }
    pen.restore();
  }
}
