// The match given out by its parts: each is a source of its own, and those who watch it hear only when something in it
// is another. The engine tells the match anew with every picture; the most of it stays the same.
import { armsView, crosshairView } from "./arms";
import { askView } from "./asks";
import { chartView } from "./chart";
import { clockView } from "./clock";
import { downView } from "./down";
import { centreView, gainsView, killsView, newsView, promotionView } from "./feed";
import { fireteamView } from "./fireteam";
import { goalsView } from "./goals";
import type { Match } from "./match";
import { HUD_NAMES, type HudName, type HudNumbers } from "./numbers";
import { ownView } from "./own";
import { papersView } from "./papers";
import { promptView } from "./prompt";
import { scoresView } from "./scores";
import { sightView } from "./sight";
import { derived, type Source, whileSame } from "./source";
import { talkView } from "./talk";
import { targetView } from "./target";
import type { GoalsView, LinkView } from "./view";
import { waitView, watchView } from "./wait";
import { worldView } from "./world";

const linkView = ({ numbers: n }: Match): LinkView => ({ lost: (n?.connectionLost ?? 0) !== 0, ping: n?.ping ?? 0 });

/** What moves with every picture. Most parts have nothing of it, or are right with what it was a moment ago. */
const MOVING: ReadonlySet<HudName> = new Set<HudName>([
  ...(["time", "stamina", "breath", "charge", "heat", "grenadeLeft", "spread", "hintAge", "hintValue"] as const),
  ...(["x", "y", "z", "yaw", "pitch", "layer", "damageEnd", "damageAngle", "targetAge", "targetHealth"] as const),
  ...(["aimPitch", "aimYaw", "weaponState"] as const),
]);
const STEADY = HUD_NAMES.filter((name) => !MOVING.has(name));
/** So often it is looked at all the same, for what goes away by itself. */
const LOOKS_MS = 250;

const sameNumbers = (a: HudNumbers | null, b: HudNumbers | null): boolean =>
  a === b || (a !== null && b !== null && STEADY.every((name) => a[name] === b[name]));

/** The match without what only moves: it stays the same object until more than that is another. */
export function steady(match: Source<Match>): Source<Match> {
  let seen: Match | null = null;
  let given: Match | null = null;
  const same = (a: Match, b: Match): boolean =>
    Math.floor(a.time / LOOKS_MS) === Math.floor(b.time / LOOKS_MS) &&
    sameNumbers(a.numbers, b.numbers) &&
    (Object.keys(b) as (keyof Match)[]).every((key) => key === "time" || key === "numbers" || a[key] === b[key]);
  return {
    get() {
      const now = match.get();
      if (now === seen && given) return given;
      seen = now;
      return given && same(given, now) ? given : (given = now);
    },
    subscribe: match.subscribe,
  };
}

/** Parts that show something of what moves: a bar that is full, how far the work is. */
const MOVES = {
  own: ownView,
  arms: armsView,
  target: targetView,
  prompt: promptView,
  sight: sightView,
} satisfies Record<string, (state: Match) => unknown>;

/** How each part is made. Null, or an empty list: there is nothing to draw now. */
const MAKE = {
  fireteam: fireteamView,
  clock: clockView,
  world: worldView,
  chart: chartView,
  kills: killsView,
  news: newsView,
  gains: gainsView,
  promotion: promotionView,
  talk: talkView,
  ask: askView,
  down: downView,
  wait: waitView,
  watch: watchView,
  crosshair: crosshairView,
  papers: papersView,
  centre: centreView,
  link: linkView,
  scores: scoresView,
} satisfies Record<string, (state: Match) => unknown>;

type Made<M extends Record<string, (state: Match) => unknown>> = {
  readonly [K in keyof M]: Source<ReturnType<M[K]>>;
};
export type Parts = Made<typeof MOVES> & Made<typeof MAKE> & { readonly goals: Source<GoalsView> };

const made = <M extends Record<string, (state: Match) => unknown>>(from: Source<Match>, makers: M): Made<M> =>
  Object.fromEntries(Object.entries(makers).map(([name, make]) => [name, derived(from, make)])) as unknown as Made<M>;

/** `still`: the match without what moves (steady). */
export const partsOf = (match: Source<Match>, still: Source<Match>): Parts => ({
  ...made(match, MOVES),
  ...made(still, MAKE),
  goals: derived(
    whileSame(still, ({ marks, spots, strings, map, numbers: n }) => [
      marks.marks,
      spots,
      strings,
      map,
      n?.class,
      n?.team,
    ]),
    (state) => goalsView(state),
  ),
});
