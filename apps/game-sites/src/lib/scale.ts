// The radio's scale: every server of the list stands on it as a station, in the list's order. Where a station and its
// name go, and what is written under them. Pure: whoever draws it measures the letters.
import { people } from "@nostalgia/site/src/lib/servers";
import { countryName, type Server, type SortKey } from "./view";

type Measure = (text: string) => number;

/** How far along the scale a station stands, 0 to 1. One alone stands in the middle. */
export const share = (index: number, count: number): number => (count < 2 ? 0.5 : Math.max(0, index) / (count - 1));

/** How full a server is, 0 to 1. */
export const fullnessOf = ({ players, slots }: Pick<Server, "players" | "slots">): number =>
  slots > 0 ? Math.max(0, Math.min(1, players / slots)) : 0;

/** The scale's glass in pixels: its width, and what stays free at both ends. */
export type Glass = { width: number; pad: number };
export const placeOf = ({ width, pad }: Glass, index: number, count: number): number =>
  pad + (width - 2 * pad) * share(index, count);

/** The station nearest to a point on the glass; -1 without any. */
export function nearest({ width, pad }: Glass, x: number, count: number): number {
  if (count < 2) return count - 1;
  return Math.max(0, Math.min(count - 1, Math.round(((x - pad) / (width - 2 * pad)) * (count - 1))));
}

/** Where a station's name stands: on which line, and whether it runs back to the left. */
export type Lettering = { row: number; back: boolean };

/**
 * Which stations have room for their names. A name may not lie on another, nor on the thin line that comes down to its
 * station from one above. The lines take turns, so neighbours stand on different ones.
 */
export function lettering(
  glass: Glass,
  list: readonly Pick<Server, "address" | "name">[],
  lines: number,
  measure: Measure,
): Map<string, Lettering> {
  const names: { row: number; from: number; to: number }[] = [];
  const stems: { row: number; x: number }[] = [];
  const out = new Map<string, Lettering>();
  const fits = (row: number, x: number, from: number, to: number): boolean =>
    from >= 4 &&
    to <= glass.width - 5 &&
    !names.some((name) => name.row === row && name.from < to && from < name.to) &&
    !stems.some((stem) => stem.row < row && stem.x > from - 3 && stem.x < to) &&
    !names.some((name) => name.row > row && name.from - 2 < x && x < name.to);
  let turn = 0;
  list.forEach(({ address, name }, index) => {
    const x = placeOf(glass, index, list.length);
    const long = measure(name) + 9;
    for (let step = 0; step < lines; step++) {
      const row = (turn + step) % lines;
      for (const back of [false, true]) {
        const from = back ? x - long : x - 1;
        const to = back ? x + 1 : x + long;
        if (!fits(row, x, from, to)) continue;
        names.push({ row, from, to });
        stems.push({ row, x });
        out.set(address, { row, back });
        turn = row + 1;
        return;
      }
    }
  });
  return out;
}

/** What is written under the scale: `text` under the stations `from` to `to`, all of which it holds for. */
export type Unit = { from: number; to: number; text: string };

const VALUES: Record<SortKey, (server: Server, map: (name: string) => string) => string> = {
  name: ({ name }) => name.slice(0, 1).toUpperCase(),
  mode: () => "",
  map: (server, map) => map(server.map),
  country: (server) => countryName(server),
  players: (server) => String(people(server)),
};

/** The sorted column's own values, where they change. */
export function units(list: readonly Server[], by: SortKey, map: (name: string) => string = (name) => name): Unit[] {
  const out: Unit[] = [];
  list.forEach((server, index) => {
    const text = VALUES[by](server, map);
    const last = out.at(-1);
    if (last?.text === text) last.to = index;
    else out.push({ from: index, to: index, text });
  });
  return out;
}

/** A unit in pixels: its left edge, and for one under a single station the tick that points at it, from there. */
export type Written = { text: string; left: number; tick?: number };

/** A map or a country stands in the middle of its stations, and only where they are wide enough for its name. */
export function spanning(glass: Glass, of: readonly Unit[], count: number, measure: Measure) {
  const at = (index: number) => placeOf(glass, index, count);
  const written: Written[] = [];
  const cuts: number[] = [];
  for (const { from, to, text } of of) {
    if (from > 0) cuts.push((at(from - 1) + at(from)) / 2);
    const long = measure(text);
    if (text && at(to) - at(from) + 8 > long) written.push({ text, left: (at(from) + at(to)) / 2 - long / 2 });
  }
  // Alone on the scale it has all of it.
  if (of.length === 1 && written.length === 0 && of[0]!.text)
    written.push({ text: of[0]!.text, left: glass.width / 2 - measure(of[0]!.text) / 2 });
  return { written, cuts };
}

/** A number or a letter stands at the first station that has it. Those without room are left out; the first is always there. */
export function pointing(
  glass: Glass,
  of: readonly Unit[],
  count: number,
  gap: number,
  measure: Measure,
  word = "",
): Written[] {
  const written: Written[] = [];
  let end = Number.NEGATIVE_INFINITY;
  for (const [index, { from, text: value }] of of.entries()) {
    const text = index === 0 ? value + word : value;
    const long = measure(text);
    const x = placeOf(glass, from, count);
    const left = Math.max(8, Math.min(glass.width - long - 8, x - (text.length === 1 ? long / 2 : 4)));
    if (left < end + gap) continue;
    end = left + long;
    written.push({ text, left, tick: x - left });
  }
  return written;
}

/** The three digits of a counter's drums. */
export const digits = (n: number): string[] => [...String(Math.min(999, Math.max(0, n))).padStart(3, "0")];
