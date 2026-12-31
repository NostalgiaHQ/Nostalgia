import { describe, expect, it } from "vitest";
import type { HudNumbers } from "./numbers";
import { matchOf } from "./preview/scene";
import type { GoalThing, Live } from "./view";
import { onScreen, sightOf, worldMarks, worldView } from "./world";
import { STILL } from "./live";

const size = { width: 1600, height: 900 };
const live = (more: Partial<Live> = {}): Live => ({ ...STILL, eyes: 0, ...more });
const goal = (x: number, y: number, z = 0): GoalThing => ({
  key: "a",
  kind: "goal",
  at: { x, y, z },
  heading: null,
  name: "The gate",
  sign: "door",
  main: true,
  counts: true,
  verb: "Blow up",
  near: true,
  satchel: false,
  goal: 1,
});

describe("signs over the picture", () => {
  it("are in the middle for what one looks at, and to the right for what lies there", () => {
    expect(onScreen(live(), { x: 0, y: 1000, z: 0 }, size)).toEqual({ left: 800, top: 450, ahead: true });
    const right = onScreen(live(), { x: 500, y: 1000, z: 0 }, size);
    expect(right.left).toBeGreaterThan(800);
    expect(onScreen(live(), { x: 0, y: 1000, z: 100 }, size).top).toBeLessThan(450);
    expect(onScreen(live({ heading: 180 }), { x: 0, y: 1000, z: 0 }, size).ahead).toBe(false);
  });

  it("go down when one looks up", () => {
    expect(onScreen(live({ pitch: 10 }), { x: 0, y: 1000, z: 0 }, size).top).toBeGreaterThan(450);
  });

  it("see as much as the game does: the sides of a wide picture get more", () => {
    const { x, y } = sightOf(90, { width: 1280, height: 960 });
    expect(x).toBeCloseTo(1);
    expect(y).toBeCloseTo(0.75);
    expect(sightOf(90, size)).toMatchObject({ y: expect.closeTo(0.75) });
    // At the edge of what one sees a place is at the picture's edge.
    expect(onScreen(live(), { x: 1000, y: 1000, z: 0 }, { width: 1280, height: 960 }).left).toBeCloseTo(1280);
  });

  it("say what to do and how far it is", () => {
    const [mark] = worldMarks([goal(0, 1000)], live(), size);
    expect(mark).toMatchObject({ text: "Blow up, 25 m", aside: false, scale: 0.5, main: true });
  });

  it("wait at the edge for what is behind or aside, and are gone near and far", () => {
    const [behind] = worldMarks([goal(50, -1000)], live(), size);
    expect(behind!.aside).toBe(true);
    const [aside] = worldMarks([goal(1500, 100)], live(), size);
    expect(aside).toMatchObject({ aside: true });
    expect(aside!.left).toBeCloseTo(1520);
    expect(worldMarks([goal(0, 90)], live(), size)).toEqual([]);
    expect(worldMarks([goal(0, 2100)], live(), size)).toEqual([]);
  });

  it("are there for who plays, and for nobody else", () => {
    const of = (numbers: Partial<HudNumbers>) => worldView(matchOf({ numbers })).length;
    expect(of({})).toBeGreaterThan(0);
    expect([
      of({ team: 3 }),
      of({ health: 0 }),
      of({ moveFlags: 16384 }),
      of({ moveType: 5 }),
      of({ client: 1 }),
    ]).toEqual([0, 0, 0, 0, 0]);
  });
});
