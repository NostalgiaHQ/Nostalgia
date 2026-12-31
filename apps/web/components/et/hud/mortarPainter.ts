// Paints the mortar's two scales on a canvas each: the direction below the picture's middle and the height beside it. The
// mark in the middle is where it points now. Red: the last shell. Amber: where a field ops asks for fire; an arrow at the
// end of the scale means further round than one sees. The brackets are how far the mortar turns.
import type { SightView } from "@/lib/et/hud/view";
import type { Inks } from "./inks";
import { DEGREE, type FlatScale, type MortarScale, mortarScale, wayTo } from "./optics";

export type MortarView = Extract<SightView, { kind: "mortar" }>;

/** The canvas of the height in the HUD's own pixels, and where in it the scale's middle is: the direction's is flatScale's. */
export const HIGH = { width: 96, height: 284, x: 22, y: 142, half: 132 } as const;

type Pen = CanvasRenderingContext2D;

function begin(pen: Pen, { width, height, x, y }: FlatScale | typeof HIGH, ratio: number, inks: Inks): void {
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  pen.clearRect(0, 0, width, height);
  pen.translate(x, y);
  pen.shadowColor = inks.deep(0.95);
  pen.shadowBlur = 2.5 * ratio;
  pen.textBaseline = "alphabetic";
}
function line(pen: Pen, colour: string, width: number, points: readonly (readonly [number, number])[]): void {
  pen.strokeStyle = colour;
  pen.lineWidth = width;
  pen.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? pen.moveTo(x, y) : pen.lineTo(x, y)));
  pen.stroke();
}
function solid(pen: Pen, colour: string, points: readonly (readonly [number, number])[]): void {
  pen.fillStyle = colour;
  pen.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? pen.moveTo(x, y) : pen.lineTo(x, y)));
  pen.closePath();
  pen.fill();
}

/** The ticks with their numbers. `along`: a point at `at` on the scale, `off` from it. */
function drawScale(
  pen: Pen,
  inks: Inks,
  { ticks, ends }: MortarScale,
  along: (at: number, off: number) => [number, number],
): void {
  for (const { at, long, out } of ticks) {
    pen.globalAlpha = out ? 0.6 : 1;
    line(pen, inks.ink, 1.2, [along(at, 0), along(at, long)]);
  }
  pen.globalAlpha = 1;
  for (const at of ends) line(pen, inks.ink, 3, [along(at, -9), along(at, 20)]);
}

export function paintDirection(
  pen: Pen,
  inks: Inks,
  ratio: number,
  now: number,
  { turns, last, asks }: MortarView,
  flat: FlatScale,
): void {
  begin(pen, flat, ratio, inks);
  const { half } = flat;
  const scale = mortarScale(now, turns, half, true);
  line(pen, inks.ink, 1.2, [
    [-half, 0],
    [half, 0],
  ]);
  drawScale(pen, inks, scale, (at, off) => [at, off]);
  pen.font = `600 15px ${inks.figures}`;
  pen.textAlign = "center";
  pen.fillStyle = inks.ink;
  for (const { at, text, out } of scale.ticks) {
    if (!text) continue;
    pen.globalAlpha = out ? 0.6 : 1;
    pen.fillText(text, at, 36);
  }
  pen.globalAlpha = 1;

  if (last) {
    const at = wayTo(now, last.heading) * DEGREE;
    pen.globalAlpha = last.share;
    if (Math.abs(at) < half)
      line(pen, inks.low, 4, [
        [at, -9],
        [at, 9],
      ]);
    pen.globalAlpha = 1;
  }
  pen.font = `600 15px ${inks.type}`;
  for (const { name, heading, share } of asks) {
    const at = wayTo(now, heading) * DEGREE;
    pen.globalAlpha = share;
    if (Math.abs(at) < half) {
      solid(pen, inks.accent, [
        [at, -7],
        [at - 7, -17],
        [at + 7, -17],
      ]);
      pen.textAlign = "center";
      pen.fillText(name, at, -22);
    } else {
      const way = Math.sign(at);
      const x = way * (half - 4);
      solid(pen, inks.accent, [
        [x + way * 8, -16],
        [x - way * 11, -23],
        [x - way * 11, -9],
      ]);
      pen.textAlign = way > 0 ? "end" : "start";
      pen.fillText(name, x - way * 17, -11);
    }
    pen.globalAlpha = 1;
  }

  solid(pen, inks.ink, [
    [0, -3],
    [-8, -15],
    [8, -15],
  ]);
  pen.font = `600 24px ${inks.figures}`;
  pen.textAlign = "center";
  pen.fillText(`${Math.round(now) % 360}°`, 0, 40);
}

export function paintHeight(pen: Pen, inks: Inks, ratio: number, now: number, { ups, last }: MortarView): void {
  begin(pen, HIGH, ratio, inks);
  const { half } = HIGH;
  const scale = mortarScale(now, ups, half, false);
  line(pen, inks.ink, 1.2, [
    [0, -half],
    [0, half],
  ]);
  drawScale(pen, inks, scale, (at, off) => [off, -at]);
  pen.font = `600 15px ${inks.figures}`;
  pen.textAlign = "start";
  pen.fillStyle = inks.ink;
  for (const { at, text, out } of scale.ticks) {
    if (!text) continue;
    pen.globalAlpha = out ? 0.6 : 1;
    pen.fillText(text, 26, 5 - at);
  }
  pen.globalAlpha = 1;

  const at = last ? (last.up - now) * DEGREE : 0;
  if (last && Math.abs(at) < half) {
    pen.globalAlpha = last.share;
    line(pen, inks.low, 4, [
      [-9, -at],
      [9, -at],
    ]);
    pen.globalAlpha = 1;
  }
  solid(pen, inks.ink, [
    [-3, 0],
    [-15, -8],
    [-15, 8],
  ]);
  pen.font = `600 24px ${inks.figures}`;
  pen.fillText(`${Math.round(now)}°`, 24, 8);
}
