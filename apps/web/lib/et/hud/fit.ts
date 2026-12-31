// How a name fits where it stands: smaller letters first, then two lines where its words meet, and dots only as the last
// way. `Measure` says how wide a text is with letters of one pixel (a canvas does it in the page), so this is pure.
export type Measure = (text: string) => number;

export interface FittedName {
  /** One line, or two. */
  lines: readonly string[];
  /** The letters' size in pixels. */
  size: number;
  /** Even so it is too wide: it ends with dots. */
  cut: boolean;
}

/** Under a face of the fireteam: the width and the sizes of the letters there, in pixels. */
export const MATE_NAME = { width: 67, size: 15, two: 11.5, least: 10 } as const;
export type NameRoom = Readonly<Record<keyof typeof MATE_NAME, number>>;

/** Sizes go in quarters of a pixel. */
const down = (size: number): number => Math.floor(size * 4) / 4;
/** Where words meet: after a space or a sign, and before a capital or a digit. */
const meets = (before: string, after: string): boolean =>
  /[ _.-]$/.test(before) || (/\p{Ll}$/u.test(before) && /^[\p{Lu}\d]/u.test(after));

export function fitName(name: string, measure: Measure, room: NameRoom = MATE_NAME): FittedName {
  const sizeOf = (lines: readonly string[]) => down(room.width / Math.max(...lines.map(measure), 0.01));
  const one = Math.min(room.size, sizeOf([name]));
  const whole: FittedName = { lines: [name], size: one, cut: false };
  if (one >= room.two) return whole;
  // By letters as one sees them, so that none is broken in two.
  const letters = [...name];
  const cuts = letters.slice(1).map((_, i) => {
    const lines = [letters.slice(0, i + 1).join(""), letters.slice(i + 1).join("")] as const;
    return { lines, size: sizeOf(lines), natural: meets(...lines) };
  });
  const widest = (list: typeof cuts) => list.toSorted((a, b) => b.size - a.size)[0];
  const natural = widest(cuts.filter((cut) => cut.natural));
  const splits = natural !== undefined && natural.size >= room.least;
  if (!splits && one >= room.least) return whole;
  const best = splits ? natural : widest(cuts);
  if (!best) return { ...whole, size: Math.max(room.least, one), cut: one < room.least };
  return {
    lines: best.lines.map((line) => line.trim()),
    size: Math.max(room.least, Math.min(room.two, best.size)),
    cut: best.size < room.least,
  };
}

/** The letters' size for a name on one line of a table. Below `least` it is cut with dots. */
export const fitLine = (name: string, width: number, size: number, measure: Measure, least = 11.5): number =>
  Math.max(least, Math.min(size, down(width / Math.max(0.01, measure(name)))));
