import { describe, expect, it } from "vitest";
import {
  apart,
  bearing,
  elevationOf,
  headingOf,
  HUD_NAMES,
  type HudNumbers,
  isOver,
  isWaiting,
  isWounded,
  metres,
  readHud,
} from "./numbers";
import { matchOf } from "./preview/scene";

describe("the player's numbers", () => {
  it("reads them by name, in the engine's order", () => {
    const numbers = readHud(Int32Array.from(HUD_NAMES, (_, i) => i + 1));
    expect(numbers).toMatchObject({ version: 1, time: 2, self: 3, impactOutside: HUD_NAMES.length });
  });

  it("reads more than it knows, and nothing of another version or too few", () => {
    const longer = Int32Array.from({ length: HUD_NAMES.length + 4 }, (_, i) => i + 1);
    expect(readHud(longer)?.time).toBe(2);
    expect(readHud(longer.map((n) => n + 1))).toBeNull();
    expect(readHud(longer.slice(0, HUD_NAMES.length - 1))).toBeNull();
  });

  it("turns the game's yaw into a heading, and a mortar's look into how steeply it points", () => {
    expect([headingOf(0), headingOf(900), headingOf(1800), headingOf(3590)]).toEqual([90, 0, 270, 91]);
    expect([elevationOf(0), elevationOf(-300), elevationOf(200)]).toEqual([60, 90, 40]);
  });

  it("tells directions on the map, north up", () => {
    const here = { x: 0, y: 0 };
    expect(bearing(here, { x: 0, y: 10 })).toBe(0);
    expect(bearing(here, { x: 10, y: 0 })).toBe(90);
    expect(bearing(here, { x: -10, y: 0 })).toBe(270);
    expect(apart(350, 20)).toBe(30);
    expect(metres(1000)).toBe(25);
  });

  it("knows who waits, lies wounded, and when the match is over", () => {
    const of = (numbers: Partial<HudNumbers>) => matchOf({ numbers }).numbers!;
    expect(isWaiting(of({ moveFlags: 16384 | 4096, client: 1 }))).toBe(true);
    expect(isWounded(of({ health: -20, moveType: 3 }))).toBe(true);
    // Whom one watches may be wounded too: that is not oneself.
    expect(isWounded(of({ health: 0, client: 1 }))).toBe(false);
    expect(isWounded(of({ health: 0, moveType: 5 }))).toBe(false);
    expect([isOver(of({})), isOver(of({ moveType: 5 })), isOver(of({ gameState: 3 }))]).toEqual([false, true, true]);
  });
});
