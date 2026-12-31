import { describe, expect, it } from "vitest";
import { menuSize } from "./size";

describe("how large the menus draw", () => {
  it("is as drawn on the picture they are made for, and grows with a larger one", () => {
    expect(menuSize({ width: 1440, height: 900 })).toEqual({ zoom: 1, room: "wide" });
    expect(menuSize({ width: 2880, height: 1800 })).toEqual({ zoom: 2, room: "wide" });
    expect(menuSize({ width: 9000, height: 9000 }).zoom).toBe(3);
  });

  it("shrinks half as fast as a smaller picture, where parts take turns", () => {
    expect(menuSize({ width: 1024, height: 640 })).toEqual({ zoom: 0.86, room: "middle" });
    expect(menuSize({ width: 1280, height: 720 }).room).toBe("middle");
  });

  it("knows a very low window and a phone on its side", () => {
    expect(menuSize({ width: 844, height: 390 }).room).toBe("low");
    expect(menuSize({ width: 1100, height: 480 }).room).toBe("low");
    expect(menuSize({ width: 1280, height: 580 }).room).toBe("middle");
  });

  it("keeps room for five classes in a narrow window, while the letters can be read", () => {
    expect(900 / menuSize({ width: 900, height: 600 }).zoom).toBeGreaterThan(1080);
    expect(menuSize({ width: 700, height: 760 }).zoom).toBe(0.65);
    expect(menuSize({ width: 390, height: 800 }).zoom).toBe(0.6);
  });

  it("does not break before the picture has a size", () => {
    expect(menuSize({ width: 0, height: 0 }).zoom).toBe(1);
  });
});
