// Where a name stands beside its sign on the large map: under it if it can, else at a side or above, so that it covers no
// other sign and no other name. A long one that finds no room gets smaller letters, and if it still covers something, a
// teammate's name is left out: their sign says enough. A name keeps its place while that is free, so it does not jump as
// people walk.

export type Beside = "under" | "left" | "right" | "over";
const ORDER: readonly Beside[] = ["under", "left", "right", "over"];

/** Pixels on the map: x and y are the middle of a sign, and `half` how far it reaches. */
export interface SignSpot {
  key: string;
  x: number;
  y: number;
  half: number;
  /** The width of its name with letters of one pixel; 0: it has none. */
  name: number;
  /** What stands after the name whatever its letters are, in pixels. */
  more?: number;
  /** Where its name belongs if nothing is there. */
  first?: Beside;
  /** The name shows even where it covers something. */
  must?: boolean;
}
export interface NamePlace {
  side: Beside;
  /** The letters' size in pixels. */
  size: number;
  /** How far to the right it is pushed, so that the map's edge doesn't cut it. Only for a name that must show. */
  shift?: number;
}

/** The letters of the names, the largest first: as large as the menus' small text, then smaller. */
export const NAME_SIZES = [15, 13.5, 12] as const;
const GAP = 3;
interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
const boxOf = ({ x, y, half, name, more = 0 }: SignSpot, { side, size, shift = 0 }: NamePlace): Box => {
  const [width, height] = [name * size + more, size + 1];
  const [left, top] = {
    under: [x - width / 2 + shift, y + half + GAP],
    over: [x - width / 2 + shift, y - half - GAP - height],
    left: [x - half - GAP - width, y - height / 2],
    right: [x + half + GAP, y - height / 2],
  }[side] as [number, number];
  return { left, top, right: left + width, bottom: top + height };
};
/** A name under or over its sign, pushed into a map of this width. */
function pushed(spot: SignSpot, place: NamePlace, width: number): NamePlace {
  if (place.side === "left" || place.side === "right") return place;
  const { left, right } = boxOf(spot, place);
  const shift = Math.round(Math.max(0, -left) - Math.max(0, right - width));
  return shift ? { ...place, shift } : place;
}
const areaOf = ({ left, top, right, bottom }: Box): number => (right - left) * (bottom - top);
/** How much of `a` lies under `b`, in square pixels. */
const shared = (a: Box, b: Box): number =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** The place of each name that shows, by the key of its sign. `size`: the map's; `before`: where they stood a moment ago. */
export function placeNames(
  spots: readonly SignSpot[],
  size: Readonly<{ width: number; height: number }>,
  before: ReadonlyMap<string, NamePlace> = new Map(),
): Map<string, NamePlace> {
  const map: Box = { left: 0, top: 0, right: size.width, bottom: size.height };
  // A name keeps its distance from the other signs too.
  const signs = spots.map(({ x, y, half }): Box => ({
    left: x - half - GAP,
    top: y - half - GAP,
    right: x + half + GAP,
    bottom: y + half + GAP,
  }));
  const names: Box[] = [];
  const placed = new Map<string, NamePlace>();
  // Those that must show choose first.
  const order = spots
    .map((spot, i) => ({ spot, i }))
    .toSorted((a, b) => Number(b.spot.must ?? 0) - Number(a.spot.must ?? 0));
  for (const { spot, i } of order) {
    if (spot.name === 0) continue;
    const covered = (place: NamePlace): number => {
      const box = boxOf(spot, place);
      const others = signs.reduce((sum, sign, n) => (n === i ? sum : sum + shared(box, sign)), 0);
      return areaOf(box) - shared(box, map) + others + names.reduce((sum, name) => sum + shared(box, name), 0);
    };
    const was = before.get(spot.key);
    const { first } = spot;
    const sides = first ? [first, ...ORDER.filter((side) => side !== first)] : ORDER;
    const places = [
      ...(was ? NAME_SIZES.filter((letters) => letters >= was.size).map((size) => ({ side: was.side, size })) : []),
      ...NAME_SIZES.flatMap((letters) => sides.map((side) => ({ side, size: letters }))),
    ];
    // A rounding must not cost a name its place.
    const free = places.find((place) => covered(place) < 1);
    const within = () => places.map((place) => pushed(spot, place, size.width));
    const best = free ?? (spot.must ? leastOf(within(), covered) : null);
    if (!best) continue;
    placed.set(spot.key, best);
    names.push(boxOf(spot, best));
  }
  return placed;
}
const leastOf = (places: readonly NamePlace[], covered: (place: NamePlace) => number): NamePlace =>
  places.map((place) => ({ place, cost: covered(place) })).toSorted((a, b) => a.cost - b.cost)[0]!.place;
