import { expect, it } from "vitest";
import { facing, mapTitle, onPicture, overviewPath, overviewPicture, placeOn } from "./overview";

const upright = { x: 100, y: 200, zoom: 2, rotated: false };
const turned = { ...upright, rotated: true };

it("puts the world's middle at the picture's, and each way where the game draws it", () => {
  for (const picture of [upright, turned])
    expect(placeOn(picture, { x: 100, y: 200 })).toEqual({ left: 0.5, top: 0.5 });
  // 8192 units over a zoom of 2 is 4096 across, and three quarters of that down. North (x) is up unless it is turned.
  expect(placeOn(upright, { x: 100 + 1536, y: 200 })).toEqual({ left: 0.5, top: 0 });
  expect(placeOn(upright, { x: 100, y: 200 + 2048 })).toEqual({ left: 0, top: 0.5 });
  expect(placeOn(turned, { x: 100 + 2048, y: 200 })).toEqual({ left: 1, top: 0.5 });
  expect(placeOn(turned, { x: 100, y: 200 + 1536 })).toEqual({ left: 0.5, top: 0 });
  expect(onPicture(placeOn(upright, { x: 100, y: 200 + 2100 }))).toBe(false);
});

it("turns the arrow the way the player looks", () => {
  expect([0, 90, -90].map((yaw) => facing(upright, yaw) + 0)).toEqual([0, -90, 90]);
  expect([0, 90].map((yaw) => facing(turned, yaw))).toEqual([90, 0]);
});

/** A bitmap of `width` by `height` palette numbers, from its top row down. */
function bitmap(width: number, height: number, cells: number[], { bits = 8, topDown = false } = {}): Uint8Array {
  const stride = (width + 3) & ~3;
  const at = 54 + 1024;
  const bytes = new Uint8Array(at + stride * height);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, 0x4d42, true);
  view.setUint32(10, at, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, topDown ? -height : height, true);
  view.setUint16(28, bits, true);
  // Blue, green, red: 0 is the ground's green, 1 a red, 2 nearly the ground's.
  bytes.set([0, 255, 0, 0, 0, 0, 200, 0, 0, 245, 0, 0], 54);
  for (let y = 0; y < height; y++)
    bytes.set(cells.slice(y * width, (y + 1) * width), at + (topDown ? y : height - 1 - y) * stride);
  return bytes;
}

it("reads the picture with the ground around the map see-through", () => {
  for (const topDown of [false, true]) {
    const { width, height, data } = overviewPicture(bitmap(3, 2, [0, 1, 0, 2, 0, 1], { topDown }));
    expect([width, height]).toEqual([3, 2]);
    const at = (x: number, y: number) => [...data.subarray((y * 3 + x) * 4, (y * 3 + x) * 4 + 4)];
    expect(at(0, 0)).toEqual([0, 255, 0, 0]);
    expect(at(1, 0)).toEqual([200, 0, 0, 255]);
    expect(at(2, 1)).toEqual([200, 0, 0, 255]);
    expect(at(0, 1)[3]).toBe(64);
  }
});

it("refuses a file that isn't such a bitmap", () => {
  expect(() => overviewPicture(new Uint8Array(80))).toThrow("Not a bitmap");
  expect(() => overviewPicture(bitmap(3, 2, [], { bits: 24 }))).toThrow("256-colour");
  expect(() => overviewPicture(bitmap(3, 2, []).subarray(0, 1080))).toThrow("cut short");
});

it("names a map's picture, and the map", () => {
  expect(overviewPath("dod_Anzio")).toBe("dod/overviews/dod_anzio.bmp");
  expect(overviewPath("../secret")).toBeUndefined();
  expect(["dod_anzio", "dod_railroad2_b2", "de_dust2"].map(mapTitle)).toEqual(["Anzio", "Railroad2 b2", "De dust2"]);
});
