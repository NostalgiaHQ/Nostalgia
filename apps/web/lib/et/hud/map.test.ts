import { describe, expect, it } from "vitest";
import { chargeTime, floorOf, gridOf, onPicture, readMap, squareOf } from "./map";

const told = {
  name: "town",
  longName: "^3The Town",
  gameType: 2,
  bounds: [-1000, 5000, 9000, -3000],
  layers: [],
  pictures: ["levelshots/town_cc"],
  briefing: { axis: "Hold*the gate.", allies: "Break it.", neutral: "" },
  objectives: [{ axis: "Primary:*Hold it.", allies: "Primary:*Break it." }],
  chargeTimes: { axis: [1, 2, 3, 4, 5], allies: [10, 20, 30, 40, 50] },
  weapons: [
    { id: 23, name: "k43", bank: 3, slot: 1, other: 37, charge: false },
    { id: 15, name: "dynamite", bank: 6, slot: 2, other: 0, charge: true },
  ],
};
const read = (more: Record<string, unknown> = {}) => readMap(JSON.stringify({ ...told, ...more }));

describe("the map as the engine tells it", () => {
  it("reads its title, texts and weapons", () => {
    const map = read()!;
    expect(map).toMatchObject({
      name: "town",
      title: "The Town",
      bounds: { left: -1000, top: 5000, right: 9000, bottom: -3000 },
      briefing: { axis: "Hold the gate.", allies: "Break it.", watch: "" },
      objectives: [{ axis: ["Primary:", "Hold it."], allies: ["Primary:", "Break it."] }],
    });
    expect([...map.charging]).toEqual([15]);
    // A rifle's grenades are under the rifle's key.
    expect([map.banks.get(23), map.banks.get(37), map.banks.get(15)]).toEqual([3, 3, 6]);
    expect(chargeTime(map, "allies", "engineer")).toBe(30);
  });

  it("goes without a picture, and takes nothing it can't read", () => {
    expect(read({ bounds: null })?.bounds).toBeNull();
    expect(read({ longName: "" })?.title).toBe("town");
    expect([readMap("{"), readMap("{}"), read({ bounds: [1, 2] })]).toEqual([null, null, null]);
  });

  it("tells where a place is on the picture: north is up", () => {
    const { bounds } = read()!;
    expect(onPicture(bounds!, { x: 1500, y: 3000 })).toEqual({ left: 0.25, top: 0.25 });
    expect(onPicture(bounds!, { x: 4000, y: -3000 })).toEqual({ left: 0.5, top: 1 });
  });

  it("takes the floor whose top is over somebody, the last one for who is higher", () => {
    expect([0, 100, 101, 900].map((z) => floorOf([100, 300], z))).toEqual([0, 0, 1, 1]);
    expect(floorOf([], 50)).toBe(0);
  });

  it("names the squares as the original does", () => {
    const { bounds } = read()!;
    // 10000 wide: 8 squares of 1200, what is left goes to both ends; 8000 high has too few of them, so they are smaller.
    const grid = gridOf(bounds!);
    expect(grid.columns).toHaveLength(9);
    expect(grid.columns[0]).toBeCloseTo(0.02);
    expect(grid.width).toBeCloseTo(0.12);
    expect(grid.rows).toHaveLength(8);
    expect(squareOf(bounds, { x: -1000, y: 5000 })).toBe("A 0");
    expect(squareOf(bounds, { x: -1000 + 200 + 1200 * 3 + 5, y: 5000 - 1300 })).toBe("D 1");
    expect(squareOf(null, { x: 0, y: 0 })).toBeNull();
  });
});
