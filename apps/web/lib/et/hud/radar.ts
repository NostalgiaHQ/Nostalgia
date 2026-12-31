// The round map: what it shows (a new RadarView with each snapshot), and where each sign stands in a picture of the page
// (a RadarFrame out of it and Live). What lies beyond the ring is told at its edge, at any distance: an objective's sign
// waits inside the ring and a point goes through the ring towards its place; a mate out there is a dot on the ring.
import { type Match } from "./match";
import { apart, bearing, isOver, turned } from "./numbers";
import { pictureView, thingsOf } from "./things";
import type { GoalThing, Live, MapThing, RadarDot, RadarFrame, RadarView, RimPoint } from "./view";

/** How much of the map it shows: the map's width over the radar's. The player's keys go in the original's steps. */
export const ZOOM = { start: 2.9, least: 0.7, most: 7.4, step: 1.2 } as const;
/** With the mortar set up one has to see further. */
const MORTAR_ZOOM = 1.4;
/** How far out a far objective's sign waits, of the radius. */
export const PIN = 0.79;
/** Two signs waiting no further apart than this would lie on each other: the first tells the direction for both. */
const SIGNS_APART = 19;
/** A mate's dot, or a letter of the compass, no further from an objective's point than this gives way to it. */
const DOTS_APART = 11;
const LETTERS_APART = 15;
/** A point is whole when its thing is this much of the radius outside. */
const FADES = 0.06;

export const zoomed = (zoom: number, closer: boolean): number =>
  Math.min(ZOOM.most, Math.max(ZOOM.least, closer ? zoom * ZOOM.step : zoom / ZOOM.step));

export function radarView(state: Match, zoom: number = ZOOM.start): RadarView | null {
  const n = state.numbers;
  if (!n || isOver(n)) return null;
  return {
    picture: pictureView(state),
    zoom: n.crosshairShown === 2 ? Math.min(zoom, MORTAR_ZOOM) : zoom,
    things: thingsOf(state, false),
  };
}

/** A map without a picture: as wide as most are. */
const NO_PICTURE = 10_000;
/** The radius in the game's units. */
export function radiusOf({ picture, zoom }: RadarView): number {
  const width = picture ? Math.abs(picture.bounds.right - picture.bounds.left) : NO_PICTURE;
  return width / zoom / 2;
}

interface Seen<T extends MapThing = MapThing> {
  thing: T;
  /** Of the radius. */
  far: number;
  /** From straight ahead, with the clock. */
  turn: number;
}
/** These wait inside the ring when they are far; what is only useful does so while it is near enough to be told of. */
const pins = (thing: MapThing): boolean =>
  (thing.kind === "goal" && (thing.main || thing.counts || thing.near)) || thing.kind === "request";
/** The main one first, then the nearest. */
const important = (a: Seen, b: Seen): number => Number(isMain(b.thing)) - Number(isMain(a.thing)) || a.far - b.far;
const isMain = (thing: MapThing): boolean => thing.kind === "goal" && thing.main;

/** Of the signs that wait inside the ring those that stay: one for each direction. */
export function kept(seen: readonly Seen[]): ReadonlySet<Seen> {
  const stay: Seen[] = [];
  for (const one of seen.toSorted(important))
    if (one.far <= PIN || !stay.some((other) => other.far > PIN && apart(other.turn, one.turn) < SIGNS_APART))
      stay.push(one);
  return new Set(stay);
}

const WINDS = ["N", "E", "S", "W"] as const;

export function radarFrame(view: RadarView, live: Pick<Live, "at" | "heading">): RadarFrame {
  const radius = radiusOf(view);
  const see = (thing: MapThing): Seen => ({
    thing,
    far: Math.hypot(thing.at.x - live.at.x, thing.at.y - live.at.y) / radius,
    turn: turned(bearing(live.at, thing.at) - live.heading),
  });
  const all = view.things.map(see);
  const waiting = kept(all.filter(({ thing }) => pins(thing)));
  const on = (turn: number, far: number) => ({
    x: Math.sin((turn * Math.PI) / 180) * far,
    y: -Math.cos((turn * Math.PI) / 180) * far,
  });

  const dots: RadarDot[] = [];
  for (const seen of all) {
    const { thing, far, turn } = seen;
    const pinned = pins(thing) && far > PIN;
    if (pinned ? !waiting.has(seen) : far > 1) continue;
    dots.push({
      thing,
      ...on(turn, pinned ? PIN : far),
      turn: thing.heading === null ? null : turned(thing.heading - live.heading),
      pinned,
    });
  }

  const point = ({ thing, far, turn }: Seen, kind: RimPoint["kind"]): RimPoint => ({
    key: thing.key,
    kind,
    turn,
    strength: Math.min(1, (far - 1) / FADES),
  });
  const beyond = [...waiting].filter(({ far }) => far > 1);
  const told = beyond.map(({ turn }) => turn);
  const mates = all.filter(
    ({ thing, far, turn }) =>
      thing.kind === "friend" && thing.mate && far > 1 && !told.some((other) => apart(other, turn) < DOTS_APART),
  );
  const rim = [
    ...mates.map((mate) => point(mate, "mate")),
    // The main one is drawn last, over the others.
    ...beyond.toReversed().map((goal) => point(goal, isMain(goal.thing) ? "main" : "later")),
  ];

  return {
    picture: view.picture && placed(view.picture.bounds, live, radius),
    dots,
    rim,
    winds: WINDS.map((letter, n) => {
      const turn = turned(n * 90 - live.heading);
      return { letter, turn, hidden: told.some((other) => apart(other, turn) < LETTERS_APART) };
    }),
  };
}

function placed(
  { left, top, right, bottom }: Readonly<{ left: number; top: number; right: number; bottom: number }>,
  { at, heading }: Pick<Live, "at" | "heading">,
  radius: number,
): RadarFrame["picture"] {
  const middle = { x: (left + right) / 2, y: (top + bottom) / 2 };
  const turn = ((bearing(at, middle) - heading) * Math.PI) / 180;
  const far = Math.hypot(middle.x - at.x, middle.y - at.y) / radius;
  return {
    x: Math.sin(turn) * far,
    y: -Math.cos(turn) * far,
    width: Math.abs(right - left) / radius,
    height: Math.abs(top - bottom) / radius,
    turn: -heading,
  };
}

/** The main objective among the things, for whoever wants to say where it is. */
export const mainGoal = (view: RadarView): GoalThing | null =>
  view.things.find((thing): thing is GoalThing => thing.kind === "goal" && thing.main) ?? null;
