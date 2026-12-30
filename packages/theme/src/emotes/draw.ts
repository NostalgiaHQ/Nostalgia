// How the chat's pictures are drawn (design/chat-emotes.html, B Characters): paths in a 32 by 32 box, in dark ink on flat
// colours. art.ts lays each one down twice, first all in white and thicker, for the sticker's edge. Data, not elements, so
// the edge and the tests can read it.

/** The outline, the eyes and the mouths. */
export const INK = "#1d1a17";
/** An outline's width. */
const OUTLINE = 1.4;

export type Shape = {
  d: string;
  /** Left out for a line. */
  fill?: string;
  stroke?: string;
  width?: number;
  dash?: string;
  /** Degrees clockwise, round a point. */
  turn?: readonly [degrees: number, x: number, y: number];
};
export type Drawing = readonly Shape[];

/** A shape with an outline. */
export const inked = (d: string, fill: string, width = OUTLINE): Shape => ({ d, fill, stroke: INK, width });
/** A shape without one. */
export const flat = (d: string, fill: string): Shape => ({ d, fill });
export const line = (d: string, stroke: string, width: number, dash?: string): Shape => ({
  d,
  stroke,
  width,
  ...(dash && { dash }),
});
/** A coloured line with an outline. */
export const cord = (d: string, stroke: string, width: number): Drawing => [
  line(d, INK, Number((width + 2.6).toFixed(2))),
  line(d, stroke, width),
];

export const oval = (x: number, y: number, rx: number, ry: number): string =>
  `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0z`;
export const circle = (x: number, y: number, r: number): string => oval(x, y, r, r);
export const box = (x: number, y: number, width: number, height: number, round = 0): string =>
  round
    ? `M${x + round} ${y}h${width - round * 2}a${round} ${round} 0 0 1 ${round} ${round}v${height - round * 2}a${round} ${round} 0 0 1 ${-round} ${round}h${round * 2 - width}a${round} ${round} 0 0 1 ${-round} ${-round}v${round * 2 - height}a${round} ${round} 0 0 1 ${round} ${-round}z`
    : `M${x} ${y}h${width}v${height}h${-width}z`;
