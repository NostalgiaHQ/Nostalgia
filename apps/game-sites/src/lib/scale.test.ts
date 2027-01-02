import type { ListedGameServer } from "@nostalgia/protocol";
import { describe, expect, it } from "vitest";
import { mapName } from "./etMaps";
import { digits, fullnessOf, lettering, nearest, placeOf, pointing, share, spanning, units } from "./scale";

const GLASS = { width: 1000, pad: 20 };
const letters = (text: string) => text.length * 7;
const server = (over: Partial<ListedGameServer>) =>
  ({ name: "Friday", map: "oasis", country: "DE", players: 5, bots: 0, slots: 16, ...over }) as ListedGameServer;

describe("a station's place", () => {
  it("runs from one end of the scale to the other, and is the middle for one alone", () => {
    expect([0, 1, 2].map((index) => share(index, 3))).toEqual([0, 0.5, 1]);
    expect(share(0, 1)).toBe(0.5);
    expect([0, 1, 2].map((index) => placeOf(GLASS, index, 3))).toEqual([20, 500, 980]);
  });

  it("is found again from a point on the glass, also beyond its ends", () => {
    for (const index of [0, 7, 41]) expect(nearest(GLASS, placeOf(GLASS, index, 42), 42)).toBe(index);
    expect(nearest(GLASS, -50, 42)).toBe(0);
    expect(nearest(GLASS, 5000, 42)).toBe(41);
    expect(nearest(GLASS, 300, 1)).toBe(0);
    expect(nearest(GLASS, 300, 0)).toBe(-1);
  });
});

it("a server is never more than full, nor less than empty", () => {
  expect(fullnessOf({ players: 8, slots: 16 })).toBe(0.5);
  expect(fullnessOf({ players: 40, slots: 16 })).toBe(1);
  expect(fullnessOf({ players: 3, slots: 0 })).toBe(0);
});

describe("the names on the scale", () => {
  const many = Array.from({ length: 100 }, (_, index) => ({ address: `s${index}`, name: `Server number ${index}` }));
  const boxes = (list: typeof many, lines: number) => {
    const names = lettering(GLASS, list, lines, letters);
    return list.flatMap(({ address, name }, index) => {
      const place = names.get(address);
      if (!place) return [];
      const x = placeOf(GLASS, index, list.length);
      const long = letters(name);
      return [{ x, row: place.row, from: place.back ? x - 4 - long : x + 4, to: place.back ? x - 4 : x + 4 + long }];
    });
  };

  it("never lie on one another, on a line that comes down, or over the edge", () => {
    const drawn = boxes(many, 4);
    expect(drawn.length).toBeGreaterThan(10);
    expect(drawn.filter(({ from, to }) => from < 0 || to > GLASS.width)).toEqual([]);
    const clashes = drawn.flatMap((one) =>
      drawn.filter(
        (other) =>
          one !== other &&
          ((one.row === other.row && one.from < other.to && other.from < one.to) ||
            (one.row > other.row && other.x > one.from && other.x < one.to)),
      ),
    );
    expect(clashes).toEqual([]);
  });

  it("all show where there is room, the last one running back", () => {
    const few = many.slice(0, 5);
    const names = lettering(GLASS, few, 4, letters);
    expect(names.size).toBe(5);
    expect(names.get("s0")!.back).toBe(false);
    expect(names.get("s4")!.back).toBe(true);
  });
});

describe("what is written under the scale", () => {
  const list = [
    server({ name: "Alpha", map: "goldrush", players: 9, bots: 3 }),
    server({ name: "Anvil", map: "goldrush", players: 6 }),
    server({ name: "Bravo", map: "oasis", players: 2, country: null }),
  ];

  it("is the sorted column's own value, where it changes", () => {
    expect(units(list, "map", mapName)).toEqual([
      { from: 0, to: 1, text: "Gold Rush" },
      { from: 2, to: 2, text: "Oasis" },
    ]);
    expect(units(list, "name").map(({ text }) => text)).toEqual(["A", "B"]);
    expect(units(list, "country").map(({ text }) => text)).toEqual(["Germany", ""]);
  });

  it("counts people, not bots, as the order does", () => {
    expect(units(list, "players")).toEqual([
      { from: 0, to: 1, text: "6" },
      { from: 2, to: 2, text: "2" },
    ]);
  });

  it("names a map in the middle of its stations, if they are wide enough for it", () => {
    const of = [
      { from: 0, to: 8, text: "Oasis" },
      { from: 9, to: 9, text: "A very long name indeed" },
    ];
    const { written, cuts } = spanning(GLASS, of, 10, letters);
    expect(written.map(({ text }) => text)).toEqual(["Oasis"]);
    expect(written[0]!.left + letters("Oasis") / 2).toBeCloseTo((20 + placeOf(GLASS, 8, 10)) / 2);
    expect(cuts).toHaveLength(1);
    expect(spanning(GLASS, [{ from: 0, to: 0, text: "Oasis" }], 1, letters).written).toHaveLength(1);
  });

  it("leaves out numbers without room, but never the first, which says what they are", () => {
    const of = Array.from({ length: 200 }, (_, index) => ({ from: index, to: index, text: String(200 - index) }));
    const written = pointing(GLASS, of, 200, 30, letters, " playing");
    expect(written[0]!.text).toBe("200 playing");
    expect(written.length).toBeLessThan(30);
    written.slice(1).forEach(({ left }, index) => {
      const before = written[index]!;
      expect(left).toBeGreaterThanOrEqual(before.left + letters(before.text) + 30);
    });
  });
});

it("the drums show three digits, and 999 for more", () => {
  expect(digits(7)).toEqual(["0", "0", "7"]);
  expect(digits(68)).toEqual(["0", "6", "8"]);
  expect(digits(4200)).toEqual(["9", "9", "9"]);
});

describe("a map's name", () => {
  it("is the one people know, for Nostalgia's own map too, or else what the server gives", () => {
    expect(["goldrush", "siauliai", "mp_ice", "constructor"].map(mapName)).toEqual([
      "Gold Rush",
      "Šiauliai",
      "mp_ice",
      "constructor",
    ]);
  });
});
