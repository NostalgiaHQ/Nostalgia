import { describe, expect, it } from "vitest";
import { NAME_SIZES, type NamePlace, placeNames, type SignSpot } from "./labels";

const MAP = { width: 600, height: 400 };
const [LARGE, , SMALL] = NAME_SIZES;
/** `name`: its letters, each half as wide as it is high. */
const spot = (key: string, x: number, y: number, name = 8): SignSpot => ({ key, x, y, half: 12, name: name / 2 });
const sideOf = (placed: ReadonlyMap<string, NamePlace>, key = "a") => placed.get(key)?.side;

describe("where names stand on the map", () => {
  it("is under the sign where nothing is", () => {
    expect(placeNames([spot("a", 300, 200)], MAP).get("a")).toEqual({ side: "under", size: LARGE });
  });
  it("is beside it where another sign is under it", () => {
    const placed = placeNames([spot("a", 300, 200), spot("b", 300, 226, 0)], MAP);
    expect(sideOf(placed)).toBe("left");
    expect(placed.has("b")).toBe(false);
  });
  it("does not touch a sign beside it", () => {
    // Under "a" the name ends two pixels before the sign.
    expect(sideOf(placeNames([spot("a", 300, 200), spot("b", 344, 220, 0)], MAP))).toBe("left");
  });
  it("is inside the map at its edges", () => {
    expect(sideOf(placeNames([spot("a", 300, 392)], MAP))).not.toBe("under");
    expect(sideOf(placeNames([spot("a", 12, 392)], MAP))).toBe("right");
  });
  it("is not over another name", () => {
    const placed = placeNames([spot("a", 300, 200), spot("b", 330, 200)], MAP);
    expect(sideOf(placed)).toBe("under");
    expect(sideOf(placed, "b")).not.toBe("under");
  });
  it("stays where it was while that is free", () => {
    const before = new Map([["a", { side: "over", size: LARGE }] as const]);
    expect(placeNames([spot("a", 300, 200)], MAP, before).get("a")).toEqual({ side: "over", size: LARGE });
    // It was small there: it gets larger where it is before it goes anywhere else.
    expect(placeNames([spot("a", 300, 200)], MAP, new Map([["a", { side: "left", size: SMALL }]])).get("a")).toEqual({
      side: "left",
      size: LARGE,
    });
  });
  it("is over a starting place, unless something is there", () => {
    const camp: SignSpot = { ...spot("a", 300, 200), first: "over" };
    expect(sideOf(placeNames([camp], MAP))).toBe("over");
    expect(sideOf(placeNames([camp, spot("b", 300, 176, 0)], MAP))).toBe("under");
  });
});

describe("a long name among other signs", () => {
  const LONG = 23;
  /** A sign over and under it, and one at each side as far away as said. */
  const crowd = (away: number): SignSpot[] => [
    spot("over", 300, 174, 0),
    spot("under", 300, 226, 0),
    spot("left", 300 - away, 200, 0),
    spot("right", 300 + away, 200, 0),
  ];
  /** From the middle of its sign to the end of a name beside it, with a sign after it. */
  const reach = (size: number) => 12 + 3 + (LONG / 2) * size + 3 + 12;

  it("gets smaller letters where the large ones would cover something", () => {
    const tight = placeNames([spot("a", 300, 200, LONG), ...crowd(reach(SMALL) + 1)], MAP).get("a");
    expect(tight).toEqual({ side: "left", size: SMALL });
  });
  it("is left out where it covers something at every side: the sign stays", () => {
    const spots = [spot("a", 300, 200, LONG), ...crowd(reach(SMALL) - 10)];
    expect(placeNames(spots, MAP).has("a")).toBe(false);
  });
  it("shows all the same at a starting place, where it covers least", () => {
    const camp: SignSpot = { ...spot("a", 300, 200, LONG), more: 34, must: true };
    const placed = placeNames([camp, ...crowd(120)], MAP);
    expect(placed.get("a")?.size).toBe(SMALL);
  });
  it("is pushed into the map where the edge would cut the name of a starting place", () => {
    // Beside it there is no place: the name is wider than the map is on its left, and another sign lies there.
    const camp: SignSpot = { ...spot("a", 560, 200, LONG), more: 34, must: true };
    const place = placeNames([camp, spot("b", 510, 200, 0)], MAP).get("a");
    const width = camp.name * (place?.size ?? 0) + 34;
    expect(560 + (place?.shift ?? 0) + width / 2).toBeLessThanOrEqual(MAP.width + 0.5);
    expect(place?.shift).toBeLessThan(0);
    // Any other name goes without.
    expect(placeNames([{ ...camp, must: false }, spot("b", 510, 200, 0)], MAP).has("a")).toBe(false);
  });
  it("gives way to a starting place, whichever comes first in the list", () => {
    const camp: SignSpot = { ...spot("camp", 300, 224), more: 34, first: "over", must: true };
    const placed = placeNames([spot("mate", 370, 200, LONG), camp], MAP);
    expect(placed.get("camp")).toEqual({ side: "over", size: LARGE });
    expect(sideOf(placed, "mate")).toBe("right");
  });
});
