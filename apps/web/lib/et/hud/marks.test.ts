import { describe, expect, it } from "vitest";
import { readMarks } from "./marks";
import { readSpotted, withClasses } from "./spotted";

const mate = (over: Partial<Record<"client" | "yaw" | "health" | "powers" | "flags", number>>) => [
  over.client ?? 3,
  100,
  200,
  8,
  over.yaw ?? 0,
  over.health ?? 100,
  over.powers ?? 0,
  8,
  1,
  over.flags ?? 1,
  2,
];

describe("what is around the player", () => {
  it("reads mates, marks and requests one after another", () => {
    const values = [1, 5000, 1, 1, 1, ...mate({}), 2, 70, 10, 20, 30, 1, 4, 4, 1, 6, 11, 12, 13, 4500];
    const marks = readMarks(values)!;
    expect(marks.time).toBe(5000);
    expect(marks.mates).toMatchObject([
      {
        client: 3,
        x: 100,
        y: 200,
        z: 8,
        heading: 90,
        health: 100,
        state: "up",
        weapon: 8,
        team: 2,
        inSight: true,
        placed: true,
      },
    ]);
    expect(marks.marks).toEqual([
      { kind: "build", entity: 70, x: 10, y: 20, z: 30, team: 1, place: 4, sign: "build", satchel: true },
    ]);
    expect(marks.requests).toEqual([{ client: 6, x: 11, y: 12, z: 13, time: 4500 }]);
  });

  it("tells wounded and waiting mates, what they have on them and what they call", () => {
    const of = (over: Parameters<typeof mate>[0]) => readMarks([1, 0, 1, 0, 0, ...mate(over)])!.mates[0]!;
    expect(of({ health: -1 })).toMatchObject({ state: "waits", health: null });
    expect(of({ health: 0 })).toMatchObject({ state: "wounded", health: null });
    expect(of({ flags: 1 | 32 })).toMatchObject({ state: "wounded" });
    expect(of({ yaw: -1, powers: (1 << 5) | (1 << 7), flags: 4 | 64 | 128 | 512 })).toMatchObject({
      heading: null,
      carries: true,
      disguised: true,
      shielded: false,
      calls: "medic",
      own: true,
      picked: true,
      placed: false,
      inSight: false,
    });
  });

  it("reads nothing of another version, nor what is cut short", () => {
    expect(readMarks([2, 0, 0, 0, 0])).toBeNull();
    expect(readMarks([1, 0, 1, 0, 0, ...mate({}).slice(1)])).toBeNull();
    expect(readMarks([])).toBeNull();
  });
});

describe("what a side has spotted", () => {
  it("reads both sides' lists: with the heading of who looks somewhere, and the height on a map with floors", () => {
    const flat = readSpotted([1, 1, 0, 10, -20, 90, 7, 4, 1, 2, 55], false);
    expect(flat).toEqual([
      { team: 1, kind: "player", x: 1280, y: -2560, z: null, heading: 0, data: 7, cls: null },
      { team: 2, kind: "build", x: 128, y: 256, z: null, heading: null, data: 55, cls: null },
    ]);
    const [high] = readSpotted([1, 0, 0, 10, -20, 3, 180, 7], true);
    expect(high).toMatchObject({ z: 384, heading: 270, data: 7 });
  });

  it("gives what can be read of one cut short, and stops at a kind it does not know", () => {
    expect(readSpotted([2, 0, 4, 1, 2, 55, 4, 1], false)).toHaveLength(1);
    expect(readSpotted([2, 0, 99, 1, 2, 55, 4, 1, 2, 55], false)).toEqual([]);
    expect(readSpotted([], false)).toEqual([]);
  });

  it("puts the classes to the players among them", () => {
    const list = readSpotted([0, 2, 0, 1, 1, 0, 7, 4, 1, 2, 7], false);
    expect(withClasses(list, [7, 2]).map(({ cls }) => cls)).toEqual(["engineer", null]);
  });
});
