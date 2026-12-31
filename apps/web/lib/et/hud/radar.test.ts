import { describe, expect, it } from "vitest";
import { matchOf, unitsAt } from "./preview/scene";
import { mainGoal, PIN, radarFrame, radarView, radiusOf, ZOOM, zoomed } from "./radar";
import type { GoalThing, MapThing, RadarView } from "./view";

const at = { x: 0, y: 0, z: 0 };
/** A map of 2000 units: at a zoom of 1 the radius is 1000. */
const view = (things: readonly MapThing[]): RadarView => ({
  picture: { map: "town", bounds: { left: -1000, top: 500, right: 1000, bottom: -500 }, floor: 0, floors: 1 },
  zoom: 1,
  things,
});
/** An objective `far` units away in the direction `turn` from north. */
const goal = (key: string, turn: number, far: number, more: Partial<GoalThing> = {}): GoalThing => ({
  key,
  kind: "goal",
  at: { x: Math.sin((turn * Math.PI) / 180) * far, y: Math.cos((turn * Math.PI) / 180) * far, z: 0 },
  heading: null,
  name: key,
  sign: "wall",
  main: false,
  counts: true,
  verb: "Blow up",
  near: false,
  satchel: false,
  goal: 1,
  ...more,
});
const friend = (key: string, turn: number, far: number, mate = true): MapThing => ({
  key,
  kind: "friend",
  at: goal(key, turn, far).at,
  heading: 90,
  name: key,
  cls: "medic",
  side: "allies",
  mate,
  picked: false,
  wounded: false,
  carries: false,
  disguised: false,
  calls: null,
});

describe("the round map", () => {
  it("turns with the player: what is ahead is up", () => {
    const north = radarFrame(view([goal("a", 0, 500)]), { at, heading: 0 }).dots[0]!;
    expect([north.x, north.y]).toEqual([0, -0.5]);
    const east = radarFrame(view([goal("a", 0, 500)]), { at, heading: 90 }).dots[0]!;
    // Looking east, north is to the left.
    expect(east.x).toBeCloseTo(-0.5);
    expect(east.y).toBeCloseTo(0);
    const turn = radarFrame(view([friend("m", 0, 500)]), { at, heading: 30 }).dots[0]!.turn;
    expect(turn).toBe(60);
  });

  it("turns its letters too, and hides one that an arrow points through", () => {
    const { winds } = radarFrame(view([goal("a", 95, 3000)]), { at, heading: 45 });
    expect(winds.map(({ letter, turn, hidden }) => [letter, turn, hidden])).toEqual([
      ["N", 315, false],
      ["E", 45, true],
      ["S", 135, false],
      ["W", 225, false],
    ]);
  });

  it("lays the picture so that north on it is where north is", () => {
    const { picture } = radarFrame(view([]), { at: { x: 500, y: 0, z: 0 }, heading: 90 });
    expect(picture).toMatchObject({ width: 2, height: 1, turn: -90 });
    // Its middle is west of the player, who looks east: behind them.
    expect(picture!.x).toBeCloseTo(0);
    expect(picture!.y).toBeCloseTo(0.5);
    expect(radarFrame({ ...view([]), picture: null }, { at, heading: 0 }).picture).toBeNull();
  });

  it("keeps a far objective's sign inside, with an arrow through the ring", () => {
    const { dots, rim } = radarFrame(view([goal("main", 90, 4000, { main: true })]), { at, heading: 0 });
    expect(dots).toHaveLength(1);
    expect(dots[0]).toMatchObject({ pinned: true });
    expect(dots[0]!.x).toBeCloseTo(PIN);
    expect(rim).toMatchObject([{ key: "main", kind: "main", turn: 90, strength: 1 }]);
  });

  it("has no arrow for one inside the ring, and lets it come in as it goes out", () => {
    const rim = (far: number) => radarFrame(view([goal("a", 0, far)]), { at, heading: 0 }).rim;
    expect(rim(990)).toEqual([]);
    expect(rim(1030)[0]!.strength).toBeCloseTo(0.5);
    expect(rim(1200)[0]!.strength).toBe(1);
  });

  it("tells one of two objectives that lie in one direction: the main one, else the nearer", () => {
    const keys = (things: MapThing[]) => {
      const { dots, rim } = radarFrame(view(things), { at, heading: 0 });
      return [dots.map(({ thing }) => thing.key), rim.map(({ key }) => key)];
    };
    expect(keys([goal("near", 80, 2000), goal("far", 95, 3000)])).toEqual([["near"], ["near"]]);
    expect(keys([goal("near", 80, 2000), goal("far", 95, 3000, { main: true })])).toEqual([["far"], ["far"]]);
    expect(keys([goal("near", 80, 2000), goal("far", 105, 3000)])[0]).toHaveLength(2);
    // One inside the ring lies where it is, whatever waits in its direction.
    expect(keys([goal("inside", 80, 600), goal("far", 85, 3000)])[0]).toHaveLength(2);
  });

  it("tells far what counts; what is only useful waits until it is near", () => {
    const far = (more: Partial<GoalThing>) =>
      radarFrame(view([goal("a", 0, 3000, more)]), { at, heading: 0 }).dots.length;
    expect([far({ counts: false }), far({ counts: false, near: true }), far({})]).toEqual([0, 1, 1]);
  });

  it("puts a dot on the ring for a mate outside, unless an arrow is there", () => {
    const rim = (things: MapThing[]) =>
      radarFrame(view(things), { at, heading: 0 }).rim.map(({ key, kind }) => [key, kind]);
    expect(rim([friend("m", 10, 3000)])).toEqual([["m", "mate"]]);
    expect(rim([friend("other", 10, 3000, false)])).toEqual([]);
    expect(rim([friend("m", 10, 3000), goal("a", 15, 3000)])).toEqual([["a", "later"]]);
  });

  it("goes closer and further in steps between its ends", () => {
    expect(zoomed(1, true)).toBeCloseTo(1.2);
    expect(zoomed(ZOOM.most, true)).toBe(ZOOM.most);
    expect(zoomed(ZOOM.least, false)).toBe(ZOOM.least);
    expect(radiusOf(view([]))).toBe(1000);
    expect(radiusOf({ ...view([]), zoom: 2 })).toBe(500);
  });
});

describe("the round map of a match", () => {
  it("knows its main objective, and sees further with the mortar set up", () => {
    const radar = radarView(matchOf({}))!;
    expect(mainGoal(radar)).toMatchObject({ name: "Old City wall" });
    expect(radar.zoom).toBe(ZOOM.start);
    expect(radarView(matchOf({ numbers: { crosshairShown: 2 } }))!.zoom).toBeLessThan(ZOOM.start);
    expect(radarView(matchOf({ over: true }))).toBeNull();
  });

  it("has two arrows at most to the east from the camp: the guns lie behind the wall", () => {
    const radar = radarView(matchOf({ at: [36, 89] }))!;
    const { rim, dots } = radarFrame(radar, { at: unitsAt([36, 89]), heading: 90 });
    expect(rim.filter(({ kind }) => kind !== "mate").at(-1)).toMatchObject({ kind: "main" });
    const waiting = dots.filter(({ pinned }) => pinned);
    expect(waiting.length).toBeGreaterThan(0);
    expect(new Set(waiting.map(({ thing }) => thing.key)).size).toBe(waiting.length);
  });
});
