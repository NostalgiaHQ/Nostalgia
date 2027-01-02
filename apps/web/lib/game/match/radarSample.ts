// A made-up moment for the radar's picture in the settings window: a Counter-Terrorist in the middle of de_dust2 with
// teammates near, on another floor and out of reach. Pure, so it is tested against the radar's own maths.
import type { Eye } from "../engine/view";
import { withMark } from "./radar";
import { apply, initialState, type MatchState } from "./state";

export const SAMPLE_MAP = "de_dust2";
export const SAMPLE_ME = 1;
export const SAMPLE_VIEW: Eye = { x: -400, y: 1100, z: 0, yaw: 70, pitch: 0 };

const MATES = [
  { x: -250, y: 1650, z: 0 },
  { x: -900, y: 1500, z: 0 },
  { x: 250, y: 2050, z: 200 },
  { x: -1500, y: 2700, z: 0 },
  { x: 1500, y: 700, z: 0 },
];

/** Its teammates stand still, so when it is doesn't matter. */
export function radarSample(): MatchState {
  let state = initialState();
  for (let player = SAMPLE_ME; player <= SAMPLE_ME + MATES.length; player++)
    state = apply(state, { name: "TeamInfo", data: { player, team: "CT" } }, 0);
  const radar = MATES.reduce((r, at, i) => withMark(r, SAMPLE_ME + 1 + i, at, 0), state.radar);
  return { ...state, radar };
}
