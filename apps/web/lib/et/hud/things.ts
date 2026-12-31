// All that lies on the map, for the round one and the large one: the own side, the enemies it has spotted, objectives,
// mines, places to start from. The last lie on top.
import type { Sign } from "./art";
import { type Side, sideOf } from "./classes";
import type { Spot } from "./config";
import { callsNow } from "./fireteam";
import { mainSpot, outcomes } from "./goals";
import { deedAt, type Known, spotOfMark, spotOfSeen, spottedGoals, spottedNow, viewer } from "./known";
import { type Match, ownSide, playerOf, selfOf, sideOfPlayer } from "./match";
import type { Mark } from "./marks";
import type { Place } from "./numbers";
import { isPlayer, type Spotted } from "./spotted";
import { placeSign, VERBS } from "./steps";
import type {
  FoeThing,
  FriendThing,
  GoalThing,
  MapThing,
  MineThing,
  PictureView,
  PlaceThing,
  RequestThing,
  ShellThing,
  StartThing,
} from "./view";
import { floorOf } from "./map";

/** A call for artillery: shown so long, then it fades. */
const REQUEST_MS = 25_000;
const REQUEST_FADES_MS = 5_000;
/** Where a mortar's shell fell. */
const SHELL_MS = 5_000;
const SHELL_FADES_MS = 3_000;

/** 1 while something stays, then going to 0. */
export const fading = (age: number, stays: number, fades: number): number =>
  age <= stays ? 1 : Math.max(0, 1 - (age - stays) / fades);

/* ---- People ---- */

/** A wounded mate shows where one could see them, and in the own fireteam: so does the game's map. */
export function friends(state: Match): FriendThing[] {
  return state.marks.mates
    .filter((mate) => mate.placed && mate.state !== "waits" && (mate.state === "up" || mate.inSight || mate.own))
    .map((mate) => ({
      key: `p${mate.client}`,
      kind: "friend",
      at: { x: mate.x, y: mate.y, z: mate.z },
      heading: mate.heading,
      name: playerOf(state, mate.client)?.name ?? "",
      cls: playerOf(state, mate.client)?.cls ?? null,
      side: sideOf(mate.team) ?? "allies",
      mate: mate.own,
      picked: mate.picked,
      wounded: mate.state === "wounded",
      carries: mate.carries,
      disguised: mate.disguised,
      calls: callsNow(state, mate.client, mate),
    }));
}

export function foes(state: Match): FoeThing[] {
  const own = ownSide(state);
  const shown = new Set(state.marks.mates.map(({ client }) => client));
  return spottedNow(state)
    .filter(({ kind, data }) => isPlayer(kind) && data !== selfOf(state) && !shown.has(data))
    .map((seen) => ({ seen, side: sideOfPlayer(state, seen.data) }))
    .filter(({ side }) => side !== null && side !== own)
    .map(({ seen, side }) => ({
      key: `p${seen.data}`,
      kind: "foe",
      at: { x: seen.x, y: seen.y, z: seen.z ?? 0 },
      heading: seen.heading,
      name: "",
      cls: seen.cls ?? playerOf(state, seen.data)?.cls ?? null,
      side: side as Side,
      carries: seen.kind === "carrier",
    }));
}

/* ---- Objectives ---- */

const TAKES: Readonly<Record<Mark["kind"], Sign>> = {
  blowUp: "breach",
  build: "build",
  vehicle: "tank",
  brokenVehicle: "tank",
  trap: "satchel",
  carry: "documents",
};

const isVehicle = ({ kind }: { kind: Mark["kind"] | Spotted["kind"] }): boolean =>
  kind === "vehicle" || kind === "brokenVehicle";

/** Objectives with something to do, the main one last. Near ones come from the snapshot, far ones from what is spotted. */
export function goalThings(state: Match, side: Side = viewer(state)): GoalThing[] {
  const main = mainSpot(state, side);
  const states = outcomes(state, side);
  const found = new Map<string, GoalThing>();
  const add = (key: string, spot: Spot | null, at: Place, known: Known, kind?: Spotted["kind"]) => {
    const { mark } = known;
    const number = spot?.objectives[0] ?? null;
    const outcome = number === null ? null : (states[number - 1] ?? null);
    const what = spot ?? {
      name: "",
      post: kind === "post",
      cabinet: false,
      build: kind === "build" || mark?.kind === "build",
      destroy: kind === "destroy" || mark?.kind === "blowUp",
      vehicle: false,
      index: -1,
      said: "",
      entity: -1,
      ...at,
      objectives: [],
      main: false,
    };
    const deed = deedAt(state, what, side, outcome, known);
    found.set(key, {
      key,
      kind: "goal",
      at,
      heading: null,
      name: spot?.name ?? "",
      sign:
        spot && mark?.kind !== "vehicle" ? placeSign(spot.name, spot) : mark ? TAKES[mark.kind] : placeSign("", what),
      main: spot !== null && spot === main,
      counts: spot?.main ?? false,
      verb: VERBS[deed],
      near: mark !== undefined,
      satchel: mark?.satchel ?? false,
      goal: number,
    });
  };
  for (const mark of state.marks.marks)
    if (mark.kind !== "trap")
      add(`e${mark.entity}`, spotOfMark(state, mark), { x: mark.x, y: mark.y, z: mark.z }, { mark });
  const spotted = spottedGoals(state);
  const ofSide = spotted.filter(({ team }) => sideOf(team) === side);
  const marked = new Set(state.marks.marks.filter(isVehicle).map(({ place }) => place));
  // Of the other side one knows only that something is there.
  for (const seen of ofSide.length > 0 ? ofSide : spotted) {
    const drives = isVehicle(seen);
    const key = `${drives ? "v" : "e"}${seen.data}`;
    if (drives ? marked.has(seen.data) : found.has(key)) continue;
    const spot = spotOfSeen(state, seen);
    // The place itself is exact where the entry is on a grid. A vehicle is where the entry has it.
    const at = spot && !drives ? { x: spot.x, y: spot.y, z: spot.z } : { x: seen.x, y: seen.y, z: seen.z ?? 0 };
    add(key, spot, at, ofSide.length > 0 ? { seen } : {}, seen.kind);
  }
  // Before the first word of what is spotted the side still has its main objective.
  if (main && ![...found.values()].some((goal) => goal.main)) add(`s${main.index}`, main, main, {});
  return [...found.values()].toSorted((a, b) => Number(a.main) - Number(b.main) || Number(a.counts) - Number(b.counts));
}

/* ---- Things that stay where they are ---- */

function places(state: Match): PlaceThing[] {
  const spotted = spottedNow(state)
    .filter(({ kind }) => kind === "marker")
    .map(({ data }) => state.spots.find(({ index }) => index === data))
    .filter((spot) => spot !== undefined);
  const traps = state.marks.marks.filter(({ kind }) => kind === "trap");
  return [
    ...spotted.map((spot): PlaceThing => ({
      key: `s${spot.index}`,
      kind: "place",
      at: { x: spot.x, y: spot.y, z: spot.z },
      heading: null,
      name: spot.name,
      sign: placeSign(spot.name, spot),
    })),
    ...traps.map(({ entity, x, y, z }): PlaceThing => ({
      key: `e${entity}`,
      kind: "place",
      at: { x, y, z },
      heading: null,
      name: "Trap",
      sign: "satchel",
    })),
  ];
}

/** The own side's mines, and those of the enemy that were found. `data` of an entry is whose it is. */
function mines(state: Match): MineThing[] {
  const own = ownSide(state);
  return spottedNow(state)
    .filter(({ kind }) => kind === "mine")
    .map((mine) => ({
      key: `m${mine.x}.${mine.y}.${mine.heading ?? 0}`,
      kind: "mine",
      at: { x: mine.x, y: mine.y, z: mine.z ?? 0 },
      heading: null,
      name: "",
      own: own === null || sideOf(mine.data) === own,
    }));
}

/** Where the own side comes back; of one who watches, both sides' places. */
export function startThings(state: Match, side: Side | null = ownSide(state)): StartThing[] {
  const yours = state.start?.real ?? 0;
  return state.starts
    .filter((start) => start.side !== null && !start.closed && (side === null || start.side === side))
    .map((start) => ({
      key: `b${start.id}`,
      kind: "start",
      at: { x: start.x, y: start.y, z: start.z ?? 0 },
      heading: null,
      name: start.name,
      id: start.id,
      side: start.side!,
      players: start.players,
      yours: start.id === yours,
    }));
}

/* ---- For the mortar ---- */

export const requests = (state: Match): RequestThing[] =>
  state.marks.requests
    .map(({ client, x, y, z, time }) => ({
      key: `r${client}`,
      kind: "request" as const,
      at: { x, y, z },
      heading: null,
      name: playerOf(state, client)?.name ?? "",
      share: fading(state.time - time, REQUEST_MS, REQUEST_FADES_MS),
    }))
    .filter(({ share }) => share > 0);

/** How much of the last shell's mark still shows; 0: none. */
function shellShare(state: Match): number {
  const n = state.numbers;
  if (!n || n.crosshairShown !== 2 || n.shotAt === 0) return 0;
  // Negative: it is still in the air, and where it will fall is not known.
  return n.mortarImpactTime < 0 ? 0 : fading(n.time - n.mortarImpactTime, SHELL_MS, SHELL_FADES_MS);
}
function shell(state: Match): ShellThing[] {
  const n = state.numbers;
  const share = shellShare(state);
  if (!n || share === 0 || n.impactOutside) return [];
  return [
    { key: "shell", kind: "shell", at: { x: n.impactX, y: n.impactY, z: n.impactZ }, heading: null, name: "", share },
  ];
}

/* ---- Together ---- */

/** Everything, the lowest first. `starts`: with the places to start from, which only the large map has. */
export function thingsOf(state: Match, starts: boolean): MapThing[] {
  const goals = goalThings(state);
  return [
    ...places(state),
    ...mines(state),
    ...(starts ? startThings(state) : []),
    ...goals.filter(({ main }) => !main),
    ...friends(state),
    ...foes(state),
    ...goals.filter(({ main }) => main),
    ...requests(state),
    ...shell(state),
  ];
}

/** The picture under them. `z`: the height whose floor shows. */
export function pictureView(state: Match, z: number = state.numbers?.z ?? 0): PictureView | null {
  const { map } = state;
  if (!map?.bounds) return null;
  return {
    map: map.name,
    bounds: map.bounds,
    floor: floorOf(map.layers, z),
    floors: Math.max(1, map.pictures.length),
  };
}
