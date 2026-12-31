// The map's points: the flags to hold, and on some maps the guns, trucks and papers to take or blow up. Who owns each,
// who is taking it and how far they are, and what each is called. Pure.
import type { decodeFront } from "./messages";
import { isSide, type Side, TEAM } from "./classes";

/** What a point is, for its sign. */
export type Sign = "flag" | "gun" | "bridge" | "radio" | "papers" | "truck" | "target";
/** The game's pictures come three to a kind, no owner's, the allies' and the axis's; from the seventh kind on a map has its own. */
const SIGNS: readonly Sign[] = ["flag", "gun", "bridge", "radio", "papers", "truck"];
/** The British flag has a picture of its own among the others. */
const BRITISH_FLAG = 27;

export const signOf = (icon: number): Sign =>
  icon === BRITISH_FLAG ? "flag" : (SIGNS[Math.floor(icon / 3)] ?? "target");

/** A side at work on a point. */
export type Taking = {
  side: Side;
  /** When the time below began (ms), moved as the pace changes so that the share done stays. */
  since: number;
  /** How long the whole takes at this pace, in milliseconds. */
  takes: number;
};
/** Men of a side at a point that needs more than one. */
export type Crew = { side: Side; men: number; needed: number };

export type Point = {
  id: number;
  owner: number;
  visible: boolean;
  sign: Sign;
  /** Where it is, in the world's units. */
  x: number;
  y: number;
  taking: Taking | null;
  crew: Crew | null;
};

type Decoded<N extends keyof typeof decodeFront> = ReturnType<(typeof decodeFront)[N]>;

/** Every point afresh, as a player joins or a map restarts. One known keeps who is at work on it. */
export function pointsFrom({ points }: Decoded<"InitObj">, before: readonly Point[]): Point[] {
  return points.map(({ point, owner, visible, icons, x, y }) => {
    const known = before.find((it) => it.id === point && it.owner === owner);
    return {
      id: point,
      owner,
      visible,
      sign: signOf(icons[isSide(owner) ? owner : 0]),
      x,
      y,
      taking: known?.taking ?? null,
      crew: known?.crew ?? null,
    };
  });
}

const change = (points: readonly Point[], id: number, to: (point: Point) => Partial<Point>): readonly Point[] =>
  points.some((it) => it.id === id) ? points.map((it) => (it.id === id ? { ...it, ...to(it) } : it)) : points;

export const withOwner = (points: readonly Point[], { point, owner }: Decoded<"SetObj">): readonly Point[] =>
  change(points, point, () => ({ owner, taking: null, crew: null }));

export const withStart = (
  points: readonly Point[],
  { point, owner, seconds }: Decoded<"StartProg">,
  now: number,
): readonly Point[] =>
  change(points, point, () => ({
    taking: isSide(owner) && seconds > 0 ? { side: owner, since: now, takes: seconds * 1000 } : null,
  }));

/** Another pace: what was done stays done. */
export const withPace = (
  points: readonly Point[],
  { point, seconds }: Decoded<"ProgUpdate">,
  now: number,
): readonly Point[] =>
  change(points, point, ({ taking }) => {
    if (!taking || seconds <= 0) return {};
    const takes = seconds * 1000;
    return { taking: { ...taking, takes, since: now - done(taking, now) * takes } };
  });

export const withoutTaking = (points: readonly Point[], { point }: Decoded<"CancelProg">): readonly Point[] =>
  change(points, point, () => ({ taking: null }));

export const withCrew = (points: readonly Point[], { point, team, men, needed }: Decoded<"PlayersIn">) =>
  // 255 is the game's "none needed".
  change(points, point, () => ({
    crew: isSide(team) && men > 0 && needed < 255 ? { side: team, men, needed } : null,
  }));

/** The share of a point taken, 0 to 1. */
export const done = ({ since, takes }: Taking, now: number): number => Math.min(1, Math.max(0, (now - since) / takes));

/** A point's name to a reader, and in the middle of a sentence. */
export type PointName = { title: string; inline: string };

/** Pairs of a map's entities: `"key" "value"` between braces. */
function* entities(text: string): Generator<Map<string, string>> {
  for (const [block] of text.matchAll(/\{[^{}]*\}/g))
    yield new Map([...block.matchAll(/"([^"]*)"\s*"([^"]*)"/g)].map(([, key, value]) => [key!, value!]));
}

/** How far a point may be from its entity: the server rounds to eighths of a unit. */
const SAME_SPOT = 2;

/**
 * The flags' names, which only the map's entities tell: a word of the game's, or the maker's own words. Matched to the
 * server's points by where they stand: it numbers them from 0, and in an order of its own where a map repeats a number.
 */
export function pointNames(
  text: string,
  points: readonly Pick<Point, "id" | "x" | "y">[],
  word: (token: string) => string | undefined,
): ReadonlyMap<number, PointName> {
  const names = new Map<number, PointName>();
  for (const entity of entities(text)) {
    if (entity.get("classname") !== "dod_control_point") continue;
    const raw = entity.get("point_name");
    const [x = NaN, y = NaN] = (entity.get("origin") ?? "").trim().split(/\s+/).map(Number);
    const point = points.find((it) => Math.abs(it.x - x) < SAME_SPOT && Math.abs(it.y - y) < SAME_SPOT);
    if (!raw || !point) continue;
    const inline = (word(raw.replace(/^#/, "")) ?? raw).trim();
    const bare = inline.replace(/^the\s+/i, "");
    if (!bare) continue;
    names.set(point.id, {
      title: bare.charAt(0).toUpperCase() + bare.slice(1),
      inline: bare === inline ? inline : `the ${bare}`,
    });
  }
  return names;
}

/** What is said of a point someone is at work on. */
export function takingLine(point: Point, name: PointName | undefined, us: number): string {
  const what = name?.inline ?? "the flag";
  const side = point.taking?.side ?? point.crew?.side;
  const { crew } = point;
  const men = crew && crew.needed > 1 ? `, ${crew.men} of ${crew.needed}` : "";
  if (!point.taking && crew && crew.men < crew.needed) return `More men needed at ${what}${men}`;
  if (side === us || !isSide(us)) return `Taking ${what}${men}`;
  return `${side === TEAM.allies ? "The Allies are" : "The Axis are"} taking ${what}${men}`;
}

/** How near a point its men stand, at the most, in the world's units. */
const AT_POINT = 600;
export const isAt = (point: Pick<Point, "x" | "y">, us: { x: number; y: number }): boolean =>
  Math.hypot(point.x - us.x, point.y - us.y) <= AT_POINT;

/**
 * The point the bar under the crosshair is about: the one `here` that our side is at, else one we're losing. One our
 * side takes without us is only a ring at the top.
 */
export function pointAtWork(
  points: readonly Point[],
  us: number,
  here: (point: Point) => boolean = () => true,
): Point | null {
  const busy = points.filter((it) => it.visible && (it.taking || it.crew));
  return (
    busy.find((it) => it.taking?.side === us && here(it)) ??
    busy.find((it) => it.crew?.side === us && here(it)) ??
    busy.find((it) => it.taking && it.taking.side !== us) ??
    null
  );
}
