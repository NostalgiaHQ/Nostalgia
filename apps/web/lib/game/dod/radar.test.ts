import { describe, expect, it } from "vitest";
import { placeOn } from "./overview";
import {
  apart,
  FRONT_RADAR_SIDE as SIDE,
  FRONT_RING,
  fromUs,
  nextReach,
  outTo,
  placeSigns,
  REACHES,
  radarTurn,
  sheetUnder,
  within,
} from "./radar";

const upright = { x: 100, y: 200, zoom: 2, rotated: false };
const turned = { ...upright, rotated: true };
const us = { x: 500, y: -300, yaw: 0 };
const RIM = SIDE / 2 - FRONT_RING / 2;

it("has what we face up and what is to our right right, however the map's picture is turned", () => {
  for (const picture of [upright, turned])
    for (const yaw of [0, 60, 90, -135]) {
      const angle = (yaw * Math.PI) / 180;
      const ahead = { x: us.x + Math.cos(angle) * 750, y: us.y + Math.sin(angle) * 750 };
      const right = { x: us.x + Math.sin(angle) * 1500, y: us.y - Math.cos(angle) * 1500 };
      const at = fromUs(picture, { ...us, yaw }, ahead, SIDE, 1500);
      expect(at.x).toBeCloseTo(0);
      expect(at.y).toBeCloseTo(-SIDE / 4);
      const side = fromUs(picture, { ...us, yaw }, right, SIDE, 1500);
      expect(side.x).toBeCloseTo(SIDE / 2);
      expect(side.y).toBeCloseTo(0);
    }
});

it("lays the picture so that each spot of it is where the marks are", () => {
  for (const picture of [upright, turned])
    for (const yaw of [0, 35, -120]) {
      const here = { ...us, yaw };
      const spot = { x: 900, y: 650 };
      const sheet = sheetUnder(picture, here, SIDE, 1500);
      const { left, top } = placeOn(picture, spot);
      const [x, y] = [left * sheet.width + sheet.x, top * sheet.height + sheet.y];
      const turn = (sheet.turn * Math.PI) / 180;
      const at = fromUs(picture, here, spot, SIDE, 1500);
      expect(x * Math.cos(turn) - y * Math.sin(turn)).toBeCloseTo(at.x);
      expect(x * Math.sin(turn) + y * Math.cos(turn)).toBeCloseTo(at.y);
    }
  expect(radarTurn(upright, 0)).toBeCloseTo(0);
  expect(radarTurn(turned, 90)).toBeCloseTo(0);
});

describe("a point's sign", () => {
  it("stands on its spot while that is on the radar, without a tip", () => {
    expect(placeSigns([{ x: 30, y: -40 }], SIDE, "round")).toEqual([{ x: 30, y: -40 }]);
  });

  it("stands on the rim towards a point farther off, with its tip that way", () => {
    const [round] = placeSigns([{ x: 300, y: -400 }], SIDE, "round");
    expect(outTo(round!, "round")).toBeCloseTo(RIM);
    expect(round!.x / round!.y).toBeCloseTo(-3 / 4);
    expect(round!.tip).toBeCloseTo(36.87, 1);
    const [square] = placeSigns([{ x: 300, y: -400 }], SIDE, "rectangular");
    expect(square!.y).toBeCloseTo(-RIM);
    expect(square!.x).toBeCloseTo((RIM * 3) / 4);
  });

  it("moves onto the rim without a jump", () => {
    const near = placeSigns([{ x: 0, y: -(RIM - 0.01) }], SIDE, "round")[0]!;
    const far = placeSigns([{ x: 0, y: -(RIM + 0.01) }], SIDE, "round")[0]!;
    expect(Math.abs(near.y - far.y)).toBeLessThan(0.05);
  });

  it("makes room for others in the same direction, each tip still true", () => {
    const signs = placeSigns(
      [
        { x: 2, y: -300 },
        { x: 0, y: -500 },
        { x: -6, y: -700 },
        { x: 400, y: 0 },
      ],
      SIDE,
      "round",
    );
    for (const [i, a] of signs.entries())
      for (const b of signs.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(17);
    expect(signs[1]!.tip).toBeCloseTo(0);
    expect(signs[3]!.tip).toBeCloseTo(90);
  });
});

it("spreads angles only where they are too close, across the top and bottom too", () => {
  expect(apart([10, 100, -100], 20)).toEqual([10, 100, -100].map((a) => expect.closeTo(a) as number));
  const [a, b] = apart([179, -179], 20) as [number, number];
  expect((((b - a) % 360) + 360) % 360).toBeCloseTo(20);
  const three = apart([0, 1, 2], 20);
  expect(three.map((angle) => ((angle % 360) + 540) % 360)).toEqual([161, 181, 201].map((v) => expect.closeTo(v)));
  expect(apart([5], 20)).toEqual([5]);
  expect(apart([], 20)).toEqual([]);
});

it("leaves out men beyond its rim, and L goes round its reaches", () => {
  expect(within({ x: 60, y: 60 }, SIDE, "round")).toBe(true);
  expect(within({ x: 85, y: 85 }, SIDE, "round")).toBe(false);
  expect(within({ x: 85, y: 85 }, SIDE, "rectangular")).toBe(true);
  expect([REACHES[0], nextReach(REACHES[0]), nextReach(REACHES[1]), nextReach(REACHES[2])]).toEqual([
    1500, 3000, 750, 1500,
  ]);
});
