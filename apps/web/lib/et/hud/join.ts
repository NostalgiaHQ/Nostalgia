// Joining, and changing one's mind during a match, by steps: side, class, weapon, starting place. Each question's choices
// with what is locked and why, the bar of the steps, and what goes to the server in the end.
import type { Art } from "./art";
import { carriedBy, CLASS_NAMES, CLASSES, type ClassName, SIDE_NAMES, SIDES, type Side } from "./classes";
import { clockView } from "./clock";
import { goalsView, mainSpot } from "./goals";
import {
  armLock,
  armOf,
  classLock,
  classUse,
  isLost,
  knows,
  OPEN,
  others,
  picksNow,
  secondsBeside,
  settle,
  sideLock,
} from "./joinRules";
import { defender, viewer } from "./known";
import { levelsOf, type Match, ownSide, selfOf } from "./match";
import { distance } from "./numbers";
import { joinOrder, startOrder } from "./orders";
import { listed, skillView, weaponView } from "./pieces";
import type { Levels } from "./skills";
import { foes, friends, goalThings, pictureView, startThings } from "./things";
import {
  type ArmChoice,
  type ClassChoice,
  type JoinStep,
  JOIN_STEPS,
  type JoinView,
  type MapThing,
  type Picks,
  type SideChoice,
  type StartChoice,
} from "./view";
import { type Arm, FIRST_ARMS } from "./weapons";

const HEADS: Readonly<Record<JoinStep, string>> = {
  side: "Which side?",
  class: "What will you be?",
  weapon: "Which weapon?",
  start: "Where will you start?",
};
const LABELS: Readonly<Record<JoinStep, string>> = { side: "Side", class: "Class", weapon: "Weapon", start: "Start" };
const SIDE_SIGNS: Readonly<Record<Picks["side"], Art>> = { allies: "star", axis: "bar", watch: "binoculars" };
const LATER = "You change it at any new start.";
const GAME_PICKS = "The game picks";

const nameOfSide = (side: Picks["side"]): string => (side === "watch" ? "Watch" : SIDE_NAMES[side]);

/* ---- The choices ---- */

function sideChoice(state: Match, side: Picks["side"], picks: Picks): SideChoice {
  const on = ownSide(state);
  const map = state.map?.briefing;
  if (side === "watch") {
    const watching = [...state.players.values()].filter(({ team }) => team !== 1 && team !== 2);
    return {
      side,
      name: nameOfSide(side),
      does: "Only look",
      task: map?.watch ?? "",
      players: watching.filter(({ client }) => client !== selfOf(state)).length,
      classes: null,
      picked: picks.side === side,
      ...OPEN,
    };
  }
  const men = others(state, side);
  const counted = (cls: ClassName) => men.filter((man) => man.cls === cls).length;
  return {
    side,
    name: nameOfSide(side),
    does: on === side ? "Your side" : defender(state) === side ? "Defend" : "Attack",
    task: map?.[side] ?? "",
    players: men.length + (on === side ? 1 : 0),
    classes: knows(state, side)
      ? (Object.fromEntries(CLASS_NAMES.map((cls) => [cls, counted(cls)])) as Record<ClassName, number>)
      : null,
    picked: picks.side === side,
    ...sideLock(state, side),
  };
}

function classChoice(state: Match, cls: ClassName, picks: Picks, side: Side, levels: Levels): ClassChoice {
  const { name, does, skill } = CLASSES[cls];
  const known = knows(state, side);
  return {
    cls,
    name,
    does,
    carries: carriedBy(cls, levels),
    skill: skillView(skill, levels),
    players: known ? others(state, side).filter((man) => man.cls === cls).length : null,
    limit: known ? classUse(state, side, cls).most : null,
    picked: picks.cls === cls,
    ...classLock(state, side, cls),
  };
}

function armChoice(state: Match, arm: Arm, picked: boolean, side: Side, levels: Levels): ArmChoice {
  const weapon = weaponView(arm.id[side]);
  // Light Weapons 1 gives one more clip, of pistols to one hand.
  const more = levels.lightweapons >= 1 && arm.clip !== null ? arm.clip / (weapon.twice ? 2 : 1) : 0;
  return {
    id: arm.id[side],
    weapon,
    clip: arm.clip,
    spare: arm.spare + more,
    comes: arm.comes ?? "",
    note: arm.note ?? "",
    picked,
    ...armLock(state, side, arm),
  };
}

function startChoices(state: Match, picks: Picks): readonly StartChoice[] {
  const { side } = picks;
  if (!knows(state, side)) return [];
  const on = ownSide(state) === side;
  const real = on ? (state.start?.real ?? 0) : 0;
  const now = state.starts.find(({ id }) => id === real)?.name ?? "";
  const choices = state.starts
    .filter((start) => (start.side === side && !start.closed) || isLost(state, start.id))
    .map((start): StartChoice => {
      const lost = isLost(state, start.id);
      const players = Math.max(0, start.players - (start.id === real ? 1 : 0));
      return {
        id: start.id,
        name: start.name,
        at: { x: start.x, y: start.y, z: start.z ?? 0 },
        players,
        lost,
        words: lost
          ? now && `now: ${now}`
          : players === 0
            ? "Nobody comes back here"
            : `${players} ${players === 1 ? "comes" : "come"} back here`,
        picked: picks.start === start.id,
        ...OPEN,
      };
    });
  const anywhere: StartChoice = {
    id: 0,
    name: "Anywhere",
    at: null,
    players: 0,
    lost: false,
    words: picks.start === 0 && now && state.start?.chosen === 0 ? `now: ${now}` : GAME_PICKS,
    picked: picks.start === 0,
    ...OPEN,
  };
  return [...choices, anywhere];
}

/* ---- The words around them ---- */

function helpFor(state: Match, step: JoinStep, side: Picks["side"]): string {
  if (step === "side") return state.map?.title ?? "";
  if (step === "weapon" || side === "watch" || !knows(state, side)) return step === "start" ? "" : LATER;
  if (step === "class") {
    const men = others(state, side);
    const none = CLASS_NAMES.filter((cls) => !men.some((man) => man.cls === cls || man.nextCls === cls));
    return men.length && none.length
      ? `Nobody plays ${listed(
          none.map((cls) => CLASSES[cls].name),
          "or",
        )}.`
      : LATER;
  }
  const goal = mainSpot(state, side);
  const held = state.starts.filter((start) => start.side === side && !start.closed);
  if (!goal || held.length < 2) return "";
  const far = ({ x, y, z }: { x: number; y: number; z: number | null }) => distance({ x, y, z: z ?? goal.z }, goal);
  const [near] = held.toSorted((a, b) => far(a) - far(b));
  return `${near!.name} is nearest to ${goal.said || goal.name}.`;
}

/** What goes to the server: the side with class and weapons, then the place. Nothing for what one has already. */
function ordersFor(state: Match, picks: Picks): string[] {
  const has = picksNow(state);
  if (picks.side === "watch") return has ? [joinOrder(picks)] : [];
  const same = has && has.side === picks.side;
  const orders: string[] = [];
  if (!same || has.cls !== picks.cls || has.first !== picks.first || has.second !== picks.second)
    orders.push(joinOrder(picks));
  if (knows(state, picks.side) && picks.start !== (same ? has.start : 0)) orders.push(startOrder(picks.start));
  return orders;
}

function goLabel(state: Match, { side }: Picks, orders: readonly string[]): string {
  const on = ownSide(state);
  if (side === "watch") return on ? "Leave your side and watch" : "Watch";
  if (!on) return `Join the ${SIDE_NAMES[side]}`;
  if (on !== side) return `Change to the ${SIDE_NAMES[side]}`;
  return orders.length ? "Take this at the next start" : "Back to the match";
}

function nextStart(state: Match, side: Picks["side"]): JoinView["next"] {
  if (!knows(state, side)) return null;
  const { phase, left } = clockView(state);
  if (phase === "early") return left === null ? null : { label: "The match starts in", left };
  const wave = side === "axis" ? state.numbers?.reinfAxis : state.numbers?.reinfAllies;
  return phase === "play" && wave !== undefined && wave >= 0 ? { label: "Next start in", left: wave } : null;
}

/** The map beside the starting places: those to choose from, what is to do, and on one's own side who is where. */
function thingsBeside(state: Match, picks: Picks): readonly MapThing[] {
  const { side, start } = picks;
  return [
    ...goalThings(state, side === "watch" ? viewer(state) : side),
    ...(ownSide(state) === side ? [...friends(state), ...foes(state)] : []),
    ...(knows(state, side) ? startThings(state, side).map((thing) => ({ ...thing, yours: thing.id === start })) : []),
  ];
}

/** What the server said to a wish it refused; empty: nothing since `since` (the key of its last line before the wish). */
const REFUSAL = /not available|too many|too much|locked|full|may not|cannot|can't|must wait|\bwait\b|lives/i;
export const refusalSince = (state: Match, since: number): string =>
  state.centre && state.centre.key > since && REFUSAL.test(state.centre.text)
    ? `The server says: ${state.centre.text}`
    : "";

/**
 * The question `step` with everything around it. `wish`: what one has picked so far, which gives way where something is
 * full: `picks` of the view is what to go on with. `said`: what the server said to the last wish.
 */
export function joinView(state: Match, step: JoinStep, wish: Picks, said = ""): JoinView {
  const { picks, said: moved } = settle(state, wish);
  const watches = picks.side === "watch";
  const side: Side = picks.side === "watch" ? (ownSide(state) ?? "allies") : picks.side;
  const levels = levelsOf(state, selfOf(state));
  const first = armOf(FIRST_ARMS[picks.cls], picks.first)!;
  const starts = startChoices(state, picks);
  const orders = ordersFor(state, picks);
  const here = watches ? "side" : step;
  const second = picks.second ? weaponView(picks.second).name : "";
  const texts: Record<JoinStep, { text: string; art: Art }> = {
    side: { text: nameOfSide(picks.side), art: SIDE_SIGNS[picks.side] },
    class: { text: CLASSES[picks.cls].name, art: picks.cls },
    weapon: {
      text: [weaponView(picks.first).name, second].filter(Boolean).join(", "),
      art: weaponView(picks.first).art,
    },
    start: { text: starts.find(({ picked }) => picked)?.name ?? GAME_PICKS, art: "spawn" },
  };
  return {
    step: here,
    on: ownSide(state),
    picks,
    title: HEADS[here],
    help: helpFor(state, here, picks.side),
    sides: [...SIDES, "watch" as const].map((one) => sideChoice(state, one, picks)),
    classes: CLASS_NAMES.map((cls) => classChoice(state, cls, picks, side, levels)),
    firsts: FIRST_ARMS[picks.cls].map((arm) => armChoice(state, arm, arm === first, side, levels)),
    seconds: secondsBeside(picks.cls, first).map((arm) =>
      armChoice(state, arm, arm.id[side] === picks.second, side, levels),
    ),
    starts,
    startsKnown: knows(state, picks.side),
    trail: (watches ? JOIN_STEPS.slice(0, 1) : JOIN_STEPS).map((one, i) => ({
      step: one,
      label: LABELS[one],
      ...texts[one],
      here: one === here,
      ahead: i > JOIN_STEPS.indexOf(here),
    })),
    next: nextStart(state, picks.side),
    go: { label: goLabel(state, picks, orders), orders },
    said: said || moved,
    picture: pictureView(state, state.starts.find(({ id }) => id === picks.start)?.z ?? undefined),
    things: thingsBeside(state, picks),
    goals: goalsView(state, picks.side),
    clock: clockView(state),
    xp: state.numbers?.xp ?? 0,
  };
}
