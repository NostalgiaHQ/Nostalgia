import { expect, it } from "vitest";
import { NO_NUMBERS, readMap, readNumbers } from "./client";

it("reads the client's integers in their order", () => {
  const ints = [58, 2, 1, 18, 96, 0, 262154, 64, 1, 6, 2, 0, 0, 0, 0, 0, 0, 1, 6, 726, 40, 16];
  const memory = new Uint8Array(8 + ints.length * 4);
  const view = new DataView(memory.buffer);
  ints.forEach((n, i) => view.setInt32(8 + i * 4, n, true));
  expect(ints).toHaveLength(Object.keys(NO_NUMBERS).length);
  expect(readNumbers(memory, 8)).toMatchObject({
    stamina: 58,
    deployed: 2,
    weapon: 18,
    clip: 96,
    scoped: true,
    intermission: false,
    team: 1,
    secondsLeft: 726,
    fov: 40,
    weaponBits2: 16,
  });
  view.setInt32(8 + 19 * 4, -1, true);
  expect(readNumbers(memory, 8).secondsLeft).toBeNull();
});

it("reads what the map shows, without what it doesn't know", () => {
  const floats = [307, 372, 1.5, 1, -60, 860, 90, 3, 1, 4, 10, 20, 30, 9, 5, 0, 0, 0, 3, 70, -1, -2, 0];
  const memory = new Uint8Array(new Float32Array([0, ...floats]).buffer);
  const { picture, us, items } = readMap(memory, 4);
  expect(picture).toEqual({ x: 307, y: 372, zoom: 1.5, rotated: true });
  expect(us).toEqual({ x: -60, y: 860, yaw: 90 });
  expect(items).toEqual([
    { kind: "player", id: 4, x: 10, y: 20, yaw: 30 },
    { kind: "charge", id: 70, x: -1, y: -2, yaw: 0 },
  ]);
});
