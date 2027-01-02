// The supply crate on the screen: where its mark goes, over the crate itself or at the side of the screen it is past, and how
// far it is. Pure, so it is unit tested.
import { CRATES } from "@nostalgia/protocol/towerDefence";
import type { Eye } from "../engine/view";
import type { OnScreen } from "../engine/viewModel";
import { groundAt, middleOf } from "./build";
import type { Td } from "./feed";

const UNITS_A_METRE = 39.37;
/** How high over the ground its mark is: above the crate. */
const OVER = 56;
/** How much of the screen, from its middle, marks keep to. */
const EDGE = { x: 0.88, y: 0.72 } as const;

/** Where the crate comes down, or stands, with its mark's height. */
export function crateSpot(td: Td): readonly [x: number, y: number, z: number] | null {
  if (!td.crate) return null;
  const place = middleOf(td, td.crate.cell);
  return [place.x, place.y, groundAt(td, place) + OVER];
}

export type CrateMark = {
  /** From -1 to 1, right and up, from the middle of the screen. */
  x: number;
  y: number;
  /** The side of the screen it is past, for an arrow; null when it is on it. */
  past: "left" | "right" | null;
  metres: number;
};

/** `shown` is where the engine puts the spot on the screen; null behind the eye. */
export function crateMark(eye: Eye, spot: readonly [number, number, number], shown: OnScreen | null): CrateMark {
  const [dx, dy] = [spot[0] - eye.x, spot[1] - eye.y];
  const metres = Math.round(Math.hypot(dx, dy) / UNITS_A_METRE);
  const inside = shown && Math.abs(shown.x) <= EDGE.x;
  const keep = (y: number) => Math.min(EDGE.y, Math.max(-EDGE.y, y));
  if (inside) return { x: shown.x, y: keep(shown.y), past: null, metres };
  // Turning left goes up in degrees.
  const turn = (Math.atan2(dy, dx) * 180) / Math.PI - eye.yaw;
  const left = ((turn % 360) + 360) % 360 < 180;
  return { x: left ? -EDGE.x : EDGE.x, y: 0, past: left ? "left" : "right", metres };
}

/** How long it is on its way down at most: its notice stays as long. */
export const CRATE_FALL_MS = (CRATES.from / CRATES.sinks) * 1000;
