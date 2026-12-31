// What a side knows of the map's places: near ones by the game's own marks in the snapshot, far ones by what the server
// says the side has spotted. And from it what there is to do for the side at a place.
import { otherSide, type Side, sideOf } from "./classes";
import { CS, type Outcome, type Spot } from "./config";
import type { Mark } from "./marks";
import { type Match, ownSide } from "./match";
import type { Spotted } from "./spotted";
import { type Deed, placeSign } from "./steps";
import { readInfo, whole } from "./text";

/** What a side has spotted is told each second; the game forgets it a little later. */
const SPOTTED_MS = 2500;
/** An entry comes on a grid of 128 units: a place no further than this is the same one. */
const SAME = 420;

/** The side that holds the map; the other one attacks. */
export const defender = (state: Match): Side =>
  whole(readInfo(state.strings.get(CS.objectives) ?? "").d) === 1 ? "allies" : "axis";
/** Whose view the objectives are told from: of one who only watches the attackers'. */
export const viewer = (state: Match): Side => ownSide(state) ?? otherSide(defender(state));

export const spottedNow = (state: Match): readonly Spotted[] =>
  state.time - state.spotted.at < SPOTTED_MS ? state.spotted.list : [];

const GOALS: ReadonlySet<Spotted["kind"]> = new Set(["build", "destroy", "post", "vehicle", "brokenVehicle"]);
/** The objectives among it. */
export const spottedGoals = (state: Match): readonly Spotted[] =>
  spottedNow(state).filter(({ kind }) => GOALS.has(kind));

type Flat = Readonly<{ x: number; y: number }>;
const flat = (a: Flat, b: Flat): number => Math.hypot(a.x - b.x, a.y - b.y);

/** The place where something lies, if the server names one there. A vehicle's is only where it began. */
export function spotAt(state: Match, at: Flat): Spot | null {
  const still = state.spots.filter(({ vehicle }) => !vehicle);
  const [spot] = still.toSorted((a, b) => flat(a, at) - flat(b, at));
  return spot && flat(spot, at) <= SAME ? spot : null;
}
/** The place of an entry. A vehicle's says which one it is, as it may be far from where the place was. */
export const spotOfSeen = (state: Match, seen: Spotted): Spot | null =>
  seen.kind === "vehicle" || seen.kind === "brokenVehicle"
    ? (state.spots.find(({ index }) => index === seen.data) ?? null)
    : spotAt(state, seen);
/** A mark says its place itself, but for what somebody dropped. */
export const spotOfMark = (state: Match, mark: Mark): Spot | null =>
  state.spots.find(({ index }) => index === mark.place) ?? (mark.kind === "carry" ? null : spotAt(state, mark));

export interface Known {
  /** The game's sign for it, near the player. */
  mark?: Mark;
  /** The side's own entry of what is spotted. */
  seen?: Spotted;
}
export function knownOf(state: Match, spot: Spot, side: Side): Known {
  return {
    mark: state.marks.marks.find((mark) => mark.kind !== "trap" && spotOfMark(state, mark) === spot),
    seen: spottedGoals(state).find((seen) => sideOf(seen.team) === side && spotOfSeen(state, seen) === spot),
  };
}

/** Whose command post it is, by its name; null: whoever builds it first. */
const postOf = (name: string): Side | null =>
  /\baxis\b/i.test(name) ? "axis" : /\ball(ies|ied)\b/i.test(name) ? "allies" : null;

/** Whose a place is, or null. */
const ownerOf = ({ destroy, build }: Spot): Side | null => (destroy === build ? null : destroy ? "axis" : "allies");

/**
 * `mark.team`: who owns what can be blown up and what drives, and who may build. A vehicle that belongs to nobody is the
 * attackers' to drive, whatever its mark says.
 */
function deedByMark(state: Match, mark: Mark, spot: Spot, side: Side): Deed {
  const attacks = defender(state) !== side;
  const owner = spot.vehicle ? ownerOf(spot) : sideOf(mark.team);
  const own = owner === side;
  switch (mark.kind) {
    case "blowUp":
      return (owner ? own : !attacks) ? "defend" : "blowUp";
    case "build":
      // Without a side both may.
      return owner && !own ? "defend" : "build";
    case "vehicle":
      return (owner ? own : attacks) ? "escort" : "stop";
    case "brokenVehicle":
      return (owner ? own : attacks) ? "repair" : "defend";
    case "carry": {
      // The game has the enemy's in blue: that is what one takes.
      const you = ownSide(state);
      const taker = you && mark.sign !== "blue" ? otherSide(you) : (you ?? viewer(state));
      return taker === side ? "take" : "defend";
    }
    case "trap":
      return "none";
  }
}

/** An entry's list is that of who may build it, or of who is to break it; both sides have a wall's and a built post's. */
function deedBySeen(state: Match, seen: Spotted, spot: Spot, side: Side, outcome: Outcome): Deed {
  const attacks = defender(state) !== side;
  switch (seen.kind) {
    case "build":
      return "build";
    case "vehicle":
      return attacks ? "escort" : "stop";
    case "brokenVehicle":
      return attacks ? "repair" : "defend";
    default: {
      const owner = spot.post ? postOf(spot.name) : ownerOf(spot);
      if (owner) return owner === side ? "defend" : "blowUp";
      if (spot.post || seen.kind === "post") return outcome === "done" ? "defend" : "blowUp";
      return attacks ? "blowUp" : "defend";
    }
  }
}

/** What a side does at a place. `outcome`: of the side's own objective there. */
export function deedAt(state: Match, spot: Spot, side: Side, outcome: Outcome, { mark, seen }: Known = {}): Deed {
  if (mark) return deedByMark(state, mark, spot, side);
  if (seen) return deedBySeen(state, seen, spot, side, outcome);
  if (outcome === "done") return "none";
  const attacks = defender(state) !== side;
  // "failed" says that the other side has built it.
  if (spot.post) {
    if ((postOf(spot.name) ?? side) === side) return "build";
    return outcome === "failed" ? "blowUp" : "none";
  }
  if (spot.vehicle) return attacks ? "escort" : "stop";
  const owner = ownerOf(spot);
  if (owner === null) return !attacks ? "defend" : placeSign(spot.name, spot) === "documents" ? "take" : "attack";
  if (owner === defender(state)) return attacks ? "blowUp" : outcome === "failed" ? "none" : "defend";
  return attacks ? "build" : outcome === "failed" ? "blowUp" : "defend";
}
