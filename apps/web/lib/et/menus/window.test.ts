import { describe, expect, it } from "vitest";
import { inWindow, isInside, pictureIn, WHOLE, zoomedTo } from "./window";

const CORNER = { left: 0.95, top: 0.1 };
const MIDDLE = { left: 0.5, top: 0.5 };

describe("the part of the map that shows", () => {
  it("is all of it at first", () => {
    expect(inWindow(WHOLE, { left: 0.75, top: 0.25 })).toEqual({ left: 0.75, top: 0.25 });
    expect(pictureIn(WHOLE)).toEqual({ left: 0, top: 0, size: 1 });
  });

  it("comes closer around a place, and goes back", () => {
    const closer = zoomedTo(WHOLE, true, MIDDLE);
    expect(closer).toEqual({ zoom: 1.5, left: 0.5, top: 0.5 });
    expect(inWindow(closer, MIDDLE)).toEqual({ left: 0.5, top: 0.5 });
    expect(zoomedTo(closer, false, CORNER)).toEqual(WHOLE);
    expect(zoomedTo(WHOLE, false, CORNER)).toEqual(WHOLE);
  });

  it("never shows beyond the edges", () => {
    let window = WHOLE;
    for (let i = 0; i < 6; i++) window = zoomedTo(window, true, CORNER);
    expect(window.zoom).toBe(3.2);
    const picture = pictureIn(window);
    expect(picture.left + picture.size).toBeCloseTo(1);
    expect(picture.top).toBeCloseTo(0);
    expect(isInside(inWindow(window, CORNER))).toBe(true);
    expect(isInside(inWindow(window, { left: 0.1, top: 0.1 }))).toBe(false);
  });
});
