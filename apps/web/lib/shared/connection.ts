// How far a join has come, from the connection's state an id Tech 3 engine tells the page. Pure, so it is unit tested.

/** The engine's connstate_t, as far as the page cares. */
export const STATE = {
  disconnected: 1,
  connecting: 3,
  challenging: 4,
  connected: 5,
  loading: 6,
  primed: 7,
  active: 8,
} as const;

/** What the page shows for a state: waiting for the map, joining, in the game, or not connected. */
export type Joining = "map" | "join" | "playing" | "none";

export function joiningAt(state: number): Joining {
  if (state === STATE.active) return "playing";
  if (state === STATE.primed) return "join";
  return state >= STATE.connecting && state < STATE.primed ? "map" : "none";
}
