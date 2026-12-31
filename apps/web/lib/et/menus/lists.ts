// What a key does in a list beside the crosshair (the voice menu, the fireteam's), and how its rows fit.
import { fitLine, type Measure } from "../hud/fit";
import type { ListRow, ListView } from "../hud/view";

/** The row a key picks: its digit, or the original's letter. Null: none, or one that is locked. */
export function rowOf(view: ListView, key: string): ListRow | null {
  const row = view.rows.find((one) => one.key === key || (one.letter !== "" && one.letter === key));
  return row && !row.locked ? row : null;
}

/** Whether a key belongs to the list even where it picks nothing: a digit must not change the weapon meanwhile. */
export const isTaken = (view: ListView, key: string): boolean =>
  /^\d$/.test(key) || view.rows.some(({ letter }) => letter === key);

/** The letters of a row, in the menus' own pixels: its words, and what stands at its end. */
export const ROW = { size: 17, least: 13, end: 15, endLeast: 12.5 } as const;
/** A row's width without its digit and the edges. */
const WIDTH = 223;
const GAP = 9;
const SIGN = 17;
/** So much of a row belongs to its own words, however long what stands at its end is. */
const OWN = 96;

export interface RowSizes {
  text: number;
  more: number;
  /** The words get no narrower than this, in pixels: what stands at the end is cut before them. */
  keeps: number;
}
/** How large the words of a row are, and what stands at its end: long names get smaller letters before the list grows. */
export function rowSizes({ sign, text, more, letter }: ListRow, measure: Measure): RowSizes {
  const room = WIDTH - (sign ? SIGN + GAP : 0) - (letter ? SIGN + GAP : 0);
  const own = more ? Math.max(OWN, Math.min(measure(text) * ROW.size, room / 2)) : room;
  const end = more ? fitLine(more, room - own - GAP, ROW.end, measure, ROW.endLeast) : ROW.end;
  const left = more ? room - Math.min(measure(more) * end, room - own - GAP) - GAP : room;
  const size = fitLine(text, left, ROW.size, measure, ROW.least);
  return { text: size, more: end, keeps: more ? Math.ceil(Math.min(own, measure(text) * size)) : 0 };
}
