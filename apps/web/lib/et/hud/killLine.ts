// How a line of who died by what fits between the words under the clock and the edge of the picture: its names get smaller
// letters first, then two lines, and dots only as the last way (fit.ts). A short name leaves its room to the long one.
import { fitName, type FittedName, type Measure } from "./fit";

/** The names' letters, in the HUD's own pixels. Two lines of them are no higher than a line of the list. */
export const LETTERS = { size: 17, two: 12.5, least: 11 } as const;
/** The strip's own room at both ends, as in Lines.module.scss. */
export const ENDS = 60 + 24;
/** Between two things in the line. */
export const GAP = 8;

/** The most a line takes, and how far from the picture's middle it stays: the lines there are seldom longer. */
const MOST = 480;
const MIDDLE = 200;
/** The least two names can be read in. */
const LEAST = 280;

/** The width of a line on a picture so many of the HUD's own pixels wide. */
export const lineWidth = (wide: number): number => Math.max(LEAST, Math.min(MOST, wide / 2 - MIDDLE));

export interface NameInLine extends FittedName {
  /** It gets no wider than this. */
  width: number;
}

/** `room`: what is left for all the names together. */
export function fitNames(names: readonly string[], room: number, measure: Measure): NameInLine[] {
  const whole = names.map((name) => measure(name) * LETTERS.size);
  const half = room / names.length;
  return names.map((name, i) => {
    const others = whole.reduce((sum, width, n) => (n === i ? sum : sum + Math.min(width, half)), 0);
    const width = Math.floor(Math.max(half, room - others));
    return { ...fitName(name, measure, { ...LETTERS, width }), width };
  });
}
