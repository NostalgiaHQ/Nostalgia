import { describe, expect, it } from "vitest";
import {
  done,
  isAt,
  type Point,
  pointAtWork,
  pointNames,
  pointsFrom,
  signOf,
  takingLine,
  withCrew,
  withOwner,
  withoutTaking,
  withPace,
  withStart,
} from "./flags";

const flag = (id: number, change: Partial<Point> = {}): Point => ({
  id,
  owner: 0,
  visible: true,
  sign: "flag",
  x: 0,
  y: 0,
  taking: null,
  crew: null,
  ...change,
});
const taken = (side: 1 | 2) => ({ side, since: 0, takes: 10_000 });

describe("taking a point", () => {
  it("keeps the share done as men come and go", () => {
    const started = withStart([flag(1)], { point: 1, owner: 1, seconds: 10 }, 0);
    expect(done(started[0]!.taking!, 5000)).toBe(0.5);
    const faster = withPace(started, { point: 1, seconds: 4 }, 5000);
    expect(done(faster[0]!.taking!, 5000)).toBe(0.5);
    expect(done(faster[0]!.taking!, 7000)).toBe(1);
    expect(done(faster[0]!.taking!, 90_000)).toBe(1);
  });

  it("ends when it is called off or the owner changes", () => {
    const points = [flag(1, { taking: taken(1), crew: { side: 1, men: 2, needed: 2 } })];
    expect(withoutTaking(points, { point: 1, owner: 0 })[0]!.taking).toBeNull();
    expect(withOwner(points, { point: 1, owner: 1 })[0]).toMatchObject({ owner: 1, taking: null, crew: null });
    expect(withPace([flag(1)], { point: 1, seconds: 4 }, 0)[0]!.taking).toBeNull();
  });

  it("counts the men only where more than one is needed", () => {
    const crew = (men: number, needed: number) => withCrew([flag(1)], { point: 1, team: 1, men, needed })[0]!.crew;
    expect(crew(1, 2)).toEqual({ side: 1, men: 1, needed: 2 });
    expect(crew(0, 2)).toBeNull();
    expect(crew(1, 255)).toBeNull();
  });

  it("goes on when the server sends the points again", () => {
    const sent = { entity: 101, point: 1, owner: 0, visible: true, icons: [0, 1, 2] as const, x: 5, y: 6 };
    const before = [flag(1, { taking: taken(2) })];
    expect(pointsFrom({ points: [sent] }, before)[0]).toMatchObject({ x: 5, y: 6, taking: taken(2) });
    expect(pointsFrom({ points: [{ ...sent, owner: 2 }] }, before)[0]!.taking).toBeNull();
  });
});

it("knows what a point is by its picture", () => {
  expect([0, 2, 3, 6, 9, 12, 15, 18, 27].map(signOf)).toEqual([
    "flag",
    "flag",
    "gun",
    "bridge",
    "radio",
    "papers",
    "truck",
    "target",
    "flag",
  ]);
});

describe("the points' names", () => {
  const map = `{ "classname" "worldspawn" }
{ "classname" "dod_control_point" "point_name" "#map_flag_plaza" "point_index" "2" "origin" "923.1 -431 9" }
{ "point_index" "2" "classname" "dod_control_point" "point_name" "The Old Mill" "origin" "-10 20 9" }
{ "classname" "dod_control_point" "point_index" "4" "origin" "5 5 0" }
{ "classname" "info_target" "point_name" "nothing" "point_index" "5" "origin" "7 7 0" }`;
  const at = [
    flag(3, { x: -10, y: 20 }),
    flag(2, { x: 923.125, y: -431 }),
    flag(4, { x: 5, y: 5 }),
    flag(5, { x: 7, y: 7 }),
  ];
  const names = pointNames(map, at, (token) => (token === "map_flag_plaza" ? "the plaza" : undefined));

  it("come from the map by where the points are, in the game's words or its maker's", () => {
    expect(names.get(2)).toEqual({ title: "Plaza", inline: "the plaza" });
    expect(names.get(3)).toEqual({ title: "Old Mill", inline: "the Old Mill" });
    expect([...names.keys()]).toEqual([2, 3]);
  });

  it("are in the line under the crosshair", () => {
    const plaza = names.get(2);
    const mine = flag(2, { taking: taken(1) });
    expect(takingLine(mine, plaza, 1)).toBe("Taking the plaza");
    expect(takingLine(mine, plaza, 2)).toBe("The Allies are taking the plaza");
    expect(takingLine(mine, undefined, 1)).toBe("Taking the flag");
    expect(takingLine({ ...mine, crew: { side: 1, men: 2, needed: 2 } }, plaza, 1)).toBe("Taking the plaza, 2 of 2");
    expect(takingLine(flag(2, { crew: { side: 1, men: 1, needed: 2 } }), plaza, 1)).toBe(
      "More men needed at the plaza, 1 of 2",
    );
  });
});

it("follows the point our side is at before one we lose", () => {
  const losing = flag(1, { owner: 1, taking: taken(2) });
  const ours = flag(2, { taking: taken(1) });
  expect(pointAtWork([losing, ours], 1)?.id).toBe(2);
  expect(pointAtWork([losing, flag(2)], 1)?.id).toBe(1);
  expect(pointAtWork([{ ...losing, visible: false }], 1)).toBeNull();
  expect(pointAtWork([flag(1)], 1)).toBeNull();
  // One our men take somewhere else isn't said to be ours to take here; one we lose is, wherever we are.
  const here = (point: Point) => isAt(point, { x: 5000, y: 0 });
  expect(pointAtWork([ours], 1, here)).toBeNull();
  expect(pointAtWork([losing, ours], 1, here)?.id).toBe(1);
  expect(pointAtWork([{ ...ours, x: 4600 }], 1, here)?.id).toBe(2);
});
