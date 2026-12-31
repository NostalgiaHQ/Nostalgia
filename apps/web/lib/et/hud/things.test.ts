import { describe, expect, it } from "vitest";
import { chartView } from "./chart";
import { CS } from "./config";
import { withLine, withMarks } from "./match";
import type { Mark } from "./marks";
import { matchOf, unitsAt } from "./preview/scene";
import { fading, foes, friends, goalThings, pictureView, requests, startThings, thingsOf } from "./things";

const mark = (more: Partial<Mark>): Mark => ({
  ...unitsAt([10, 10]),
  kind: "blowUp",
  entity: 900,
  team: 1,
  place: -1,
  sign: "other",
  satchel: false,
  ...more,
});

describe("what lies on the map", () => {
  it("shows the own side with class and state", () => {
    const list = friends(matchOf({ papers: true }));
    // Miller waits for the reinforcements.
    expect(list.map(({ name }) => name)).toEqual(["Kowalski", "Reyes", "Dunn", "Hale", "Novak", "Ortiz"]);
    expect(list[0]).toMatchObject({
      cls: "medic",
      side: "allies",
      mate: true,
      wounded: false,
      heading: expect.any(Number),
    });
    expect(list.find(({ name }) => name === "Dunn")!.wounded).toBe(true);
    expect(list.find(({ name }) => name === "Hale")).toMatchObject({ carries: true, mate: false });
  });

  it("leaves out a wounded one out of sight who is in no fireteam of one's own", () => {
    const state = matchOf({});
    const mates = state.marks.mates.map((mate) => ({ ...mate, state: "wounded" as const, inSight: false }));
    expect(friends(withMarks(state, { ...state.marks, mates })).map(({ name }) => name)).toEqual([
      "Kowalski",
      "Reyes",
      "Dunn",
    ]);
  });

  it("shows the enemies the side has spotted, for a moment", () => {
    const state = matchOf({});
    expect(foes(state).map(({ side, cls }) => [side, cls])).toEqual([
      ["axis", "soldier"],
      ["axis", "fieldops"],
    ]);
    expect(foes({ ...state, time: state.time + 3000 })).toEqual([]);
  });

  it("puts near objectives from the snapshot before the same ones spotted from afar", () => {
    const goals = goalThings(matchOf({}));
    expect(new Set(goals.map(({ key }) => key)).size).toBe(goals.length);
    expect(goals.at(-1)).toMatchObject({ name: "Old City wall", main: true, near: true, verb: "Blow up", goal: 2 });
    expect(goals.find(({ name }) => name === "North gun")).toMatchObject({ near: false, main: false, counts: true });
  });

  it("keeps the main objective before anything was spotted", () => {
    const state = { ...matchOf({}), spotted: { at: 0, list: [] } };
    const bare = withMarks(state, { ...state.marks, marks: [] });
    expect(goalThings(bare)).toMatchObject([{ key: "s1", main: true, near: false }]);
  });

  it("finds the place of a mark without one by where it is, and takes its own sign where there is none", () => {
    const state = matchOf({});
    const at = (marks: Mark[]) => goalThings(withMarks(state, { ...state.marks, marks })).find(({ near }) => near);
    expect(at([mark(unitsAt([127, 81]))])).toMatchObject({ name: "Old City wall", sign: "wall" });
    expect(at([mark({ kind: "build", team: 2, sign: "build" })])).toMatchObject({
      name: "",
      sign: "build",
      verb: "Build",
    });
    expect(at([mark({ kind: "vehicle", team: 2, sign: "escort" })])).toMatchObject({ sign: "tank", verb: "Escort" });
    expect(at([mark({ kind: "brokenVehicle", team: 2 })])!.verb).toBe("Repair");
    expect(at([mark({ kind: "carry", team: 0, sign: "blue" })])).toMatchObject({ sign: "documents", verb: "Take" });
  });

  it("shows a vehicle once, where it is now", () => {
    const far = { x: 9000, y: -9000 };
    const tank = { team: 2, kind: "vehicle", z: null, heading: null, data: 0, cls: null, ...far } as const;
    const bare = matchOf({ strings: { [CS.places]: "\\s\\10\\e\\90\\x\\0\\y\\0\\z\\0\\o\\1\\n\\Heavy" } });
    const state = { ...bare, spotted: { at: bare.time, list: [tank] } };
    const seen = (marks: Mark[]) =>
      goalThings(withMarks(state, { ...state.marks, marks })).filter(({ name }) => name === "Heavy");
    expect(seen([])).toMatchObject([{ at: far, sign: "tank", verb: "Escort", near: false }]);
    const near = mark({ kind: "vehicle", team: 2, place: 0, x: 9010, y: -9020 });
    expect(seen([near])).toMatchObject([{ at: { x: 9010, y: -9020 }, verb: "Escort", near: true }]);
  });

  it("shows the places to start from on the large map only", () => {
    const state = matchOf({});
    expect(startThings(state)).toMatchObject([
      { name: "Allied camp", yours: false },
      { name: "Old City", yours: true, players: 6 },
    ]);
    expect(startThings(state, null)).toHaveLength(3);
    expect(startThings(matchOf({ lost: true })).map(({ name }) => name)).toEqual(["Allied camp"]);
    const kinds = (starts: boolean) => new Set(thingsOf(state, starts).map(({ kind }) => kind));
    expect([kinds(false).has("start"), kinds(true).has("start")]).toEqual([false, true]);
  });

  it("tells one's own mines from found ones", () => {
    const mines = thingsOf(matchOf({}), false).filter((thing) => thing.kind === "mine");
    expect(mines.map(({ own }) => own)).toEqual([true, true, false]);
  });

  it("lets a call for artillery fade", () => {
    const state = matchOf({ men: 16 });
    const asked = (age: number) =>
      requests(
        withMarks(state, { ...state.marks, requests: [{ client: 17, x: 0, y: 0, z: 0, time: state.time - age }] }),
      );
    expect(asked(1000)).toMatchObject([{ name: "Boyd", share: 1 }]);
    expect(asked(27_500)).toMatchObject([{ share: 0.5 }]);
    expect(asked(30_000)).toEqual([]);
    expect([fading(5, 10, 10), fading(15, 10, 10), fading(30, 10, 10)]).toEqual([1, 0.5, 0]);
  });

  it("has no picture where the map has none", () => {
    const state = matchOf({});
    expect(pictureView(state)).toMatchObject({ floor: 0, floors: 1 });
    expect(pictureView({ ...state, map: null })).toBeNull();
  });
});

describe("the large map", () => {
  it("has the grid, the objectives, the clock and all that lies on it", () => {
    const chart = chartView(matchOf({}))!;
    expect(chart).toMatchObject({ title: "Oasis", clock: { left: 1303 }, goals: { map: "Oasis" } });
    expect(chart.grid!.columns.length).toBeGreaterThan(6);
    expect(chart.things.some(({ kind }) => kind === "start")).toBe(true);
    expect(chartView(matchOf({ over: true }))).toBeNull();
  });

  it("follows what is called", () => {
    const state = withLine(matchOf({}), {
      is: "call",
      from: 1,
      to: "side",
      id: "Medic",
      random: 0,
      recording: -1,
      own: "",
      at: null,
      silent: false,
    });
    expect(chartView(state)!.things.find(({ name }) => name === "Kowalski")).toMatchObject({ calls: "medic" });
  });
});
