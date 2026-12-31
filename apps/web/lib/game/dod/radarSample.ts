// A made-up moment for the radar's picture in the settings window: by Anzio's plaza, with men near and flags on the
// radar and off it, one of them being taken. Pure, so it is tested against the radar's own maths.
import type { MapView } from "./client";
import type { Point } from "./flags";

export const FRONT_SAMPLE_MAP = "dod_anzio";
export const FRONT_SAMPLE_VIEW: MapView = {
  // Our own picture of the map says itself where it lies.
  picture: { x: 0, y: 0, zoom: 1, rotated: false },
  us: { x: -976, y: 1060, yaw: -24 },
  items: [
    { kind: "player", id: 2, x: -560, y: 1010, yaw: 0 },
    { kind: "player", id: 3, x: -300, y: 820, yaw: 0 },
    { kind: "player", id: 4, x: 150, y: 900, yaw: 0 },
  ],
};

const point = (id: number, x: number, y: number, owner: Point["owner"], taking: Point["taking"] = null): Point => ({
  id,
  x,
  y,
  owner,
  taking,
  visible: true,
  sign: "flag",
  crew: null,
});
export const FRONT_SAMPLE_POINTS: readonly Point[] = [
  point(1, -698, 923, 1),
  point(2, 448, 800, 1),
  point(3, 1375, 1682, 0),
  point(4, 1040, -288, 0, { side: 1, since: 0, takes: 10_000 }),
  point(5, -1495, -326, 2),
];
export const FRONT_SAMPLE_NAMES = new Map(
  ["Plaza", "Street", "Hill", "Bridge", "Laundry"].map((title, i) => [
    i + 1,
    { title, inline: `the ${title.toLowerCase()}` },
  ]),
);
