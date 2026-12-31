import { describe, expect, it } from "vitest";
import type { Side } from "./classes";
import { CS, type Spot } from "./config";
import { goalsView } from "./goals";
import { deedAt, defender, type Known, knownOf, spotAt, viewer } from "./known";
import type { Mark } from "./marks";
import { type Match, withMarks } from "./match";
import { matchOf, type Scene } from "./preview/scene";
import type { Spotted, SpottedKind } from "./spotted";
import { goalThings } from "./things";

const spotOf = (state: Match, name: string): Spot => state.spots.find((spot) => spot.name === name)!;
const mark = (more: Partial<Mark>): Mark => ({
  kind: "blowUp",
  entity: 900,
  team: 1,
  place: -1,
  sign: "attack",
  satchel: false,
  x: 0,
  y: 0,
  z: 0,
  ...more,
});
const seen = (kind: SpottedKind, side: Side): Spotted => ({
  kind,
  team: side === "axis" ? 1 : 2,
  x: 0,
  y: 0,
  z: null,
  heading: null,
  data: 900,
  cls: null,
});
/** What both sides do at a place, [Allies, Axis]: the Axis hold the map. */
function both(name: string, known: (side: Side) => Known = () => ({}), scene: Partial<Scene> = {}) {
  const as = (on: Side) => {
    const state = matchOf({ ...scene, on });
    return deedAt(state, spotOf(state, name), on, null, known(on));
  };
  return [as("allies"), as("axis")];
}

describe("the sides", () => {
  it("are known by who holds the map", () => {
    const state = matchOf({ on: null });
    expect([defender(state), viewer(state)]).toEqual(["axis", "allies"]);
    expect(defender(matchOf({ strings: { [CS.objectives]: "\\d\\1" } }))).toBe("allies");
    expect(viewer(matchOf({ on: "axis" }))).toBe("axis");
  });
});

describe("what a side does at a place", () => {
  it("is what its owner in the game's mark says, whatever sign the game has for the main ones", () => {
    const at = (more: Partial<Mark>) => both("Old City wall", () => ({ mark: mark(more) }));
    expect(at({ team: 1, sign: "attack" })).toEqual(["blowUp", "defend"]);
    expect(at({ team: 2 })).toEqual(["defend", "blowUp"]);
    expect(at({ kind: "build", team: 2, sign: "defend" })).toEqual(["build", "defend"]);
    expect(at({ kind: "build", team: 3 })).toEqual(["build", "build"]);
    expect(at({ kind: "vehicle", team: 2 })).toEqual(["escort", "stop"]);
    expect(at({ kind: "brokenVehicle", team: 2 })).toEqual(["repair", "defend"]);
    expect(at({ kind: "vehicle", team: 0 })).toEqual(["escort", "stop"]);
  });

  it("is to take the enemy's papers, which the game has in blue, and to keep one's own", () => {
    const at = (sign: Mark["sign"]) => both("Old City wall", () => ({ mark: mark({ kind: "carry", sign }) }));
    expect(at("blue")).toEqual(["take", "take"]);
    expect(at("red")).toEqual(["defend", "defend"]);
  });

  it("is known from afar by what the side has spotted", () => {
    const at = (name: string, kind: SpottedKind) => both(name, (side) => ({ seen: seen(kind, side) }));
    expect(at("North gun", "destroy")).toEqual(["blowUp", "defend"]);
    // A pump the Allies have built is the Axis' to break.
    expect(at("Oasis water pump", "destroy")[1]).toBe("blowUp");
    expect(at("Oasis water pump", "build")[0]).toBe("build");
    expect(at("Axis command post", "post")).toEqual(["blowUp", "defend"]);
  });

  it("is told by the place alone where nothing is known", () => {
    expect(both("Old City flag")).toEqual(["attack", "defend"]);
    expect(both("Old City wall")).toEqual(["blowUp", "defend"]);
    expect(both("Oasis water pump")).toEqual(["build", "defend"]);
    // Nobody can say whether the enemy has built theirs.
    expect(both("Axis command post")).toEqual(["none", "build"]);
    const state = matchOf({});
    expect(deedAt(state, spotOf(state, "Axis command post"), "allies", "failed")).toBe("blowUp");
    expect(deedAt(state, spotOf(state, "Old City wall"), "allies", "done")).toBe("none");
  });
});

describe("whose a place is", () => {
  /** A place with these bits, as the server writes them: 1 the Axis', 2 the Allies', 8 it drives. */
  const place = (flags: number, name = "Place") => ({ [CS.places]: `\\s\\${flags}\\x\\0\\y\\0\\o\\1\\n\\${name}` });
  const ALLIES_HOLD = { [CS.objectives]: "\\d\\1" };
  const nearVehicle = (team: number) => () => ({ mark: mark({ kind: "vehicle", team, place: 0 }) });

  it("turns with the side that holds the map", () => {
    expect(both("Place", undefined, { strings: place(1) })).toEqual(["blowUp", "defend"]);
    expect(both("Place", undefined, { strings: place(2) })).toEqual(["build", "defend"]);
    // Here the Axis attack: theirs is to build, the Allies' to break.
    expect(both("Place", undefined, { strings: { ...place(1), ...ALLIES_HOLD } })).toEqual(["defend", "build"]);
    expect(both("Place", undefined, { strings: { ...place(2), ...ALLIES_HOLD } })).toEqual(["defend", "blowUp"]);
  });

  it("is nobody's where both have it: to take, or to carry off", () => {
    expect(both("Bank", undefined, { strings: place(3, "Bank") })).toEqual(["attack", "defend"]);
    expect(both("Gold crates", undefined, { strings: place(3, "Gold crates") })).toEqual(["take", "defend"]);
  });

  it("makes a vehicle the attackers' where it has no owner, whatever the game's mark says", () => {
    // The game marks it as the Allies' for want of an owner, and as the Axis' where both have it.
    expect(both("Tug", nearVehicle(2), { strings: { ...place(8, "Tug"), ...ALLIES_HOLD } })).toEqual([
      "stop",
      "escort",
    ]);
    expect(both("Truck", nearVehicle(1), { strings: place(8 | 3, "Truck") })).toEqual(["escort", "stop"]);
    expect(both("Tank", nearVehicle(2), { strings: place(8 | 2, "Tank") })).toEqual(["escort", "stop"]);
  });
});

describe("what is known of a place", () => {
  it("comes from near marks, and from the side's own entries", () => {
    const state = matchOf({});
    expect(knownOf(state, spotOf(state, "Old City wall"), "allies")).toMatchObject({
      mark: { kind: "blowUp", team: 1 },
      seen: { kind: "destroy", team: 2 },
    });
    const gun = spotOf(state, "North gun");
    expect(knownOf(state, gun, "allies")).toMatchObject({ mark: undefined, seen: { kind: "destroy" } });
    expect(knownOf(state, gun, "axis").seen).toBeUndefined();
    expect(spotAt(state, { x: gun.x + 128, y: gun.y - 128 })).toBe(gun);
    expect(spotAt(state, { x: gun.x + 1000, y: gun.y })).toBeNull();
  });

  it("is the same for the list of objectives and for the map", () => {
    for (const on of ["allies", "axis"] as const) {
      const state = matchOf({ on });
      const near = withMarks(state, { ...state.marks, marks: [mark({ place: 1, sign: "attack" })] });
      const listed = new Map(goalsView(near).goals.map(({ number, verb }) => [number, verb]));
      expect(listed.get(2)).toBe(on === "allies" ? "Blow up" : "Defend");
      const things = goalThings(near).filter(({ goal }) => goal !== null);
      expect(things.map(({ goal, verb }) => [goal, verb])).toEqual(things.map(({ goal }) => [goal, listed.get(goal!)]));
    }
  });
});
