// When the tau cannon can fire again, for the ring round the crosshair in Instagib (design/half-life-instagib.html, H3).
// The mode's plugin says how long a shot takes to be ready again; our build of the client says what is left of it
// (tools/goldsrc-client/native/halflife/cannon.cpp). Pure, so each rule is tested.
import type { Suit } from "./state";

/** The StatusValue slot the plugin sends that wait in, in milliseconds (nostalgia_instagib.sma). */
export const RELOAD_SLOT = 139;
export const CANNON = "weapon_gauss";

/** One wait of the cannon's, from the shot until it can fire, on the page's clock. */
export type Cooldown = { from: number; until: number };

/** What the player's own game gives a shot, until the server's next answer brings the mode's longer wait. */
const OWN_MS = 200;
/** What is left only goes down during a wait; more than this up is news. */
const RISE_MS = 20;

/**
 * Follows the cannon's waits. Each look gives what the client says is left and the mode's whole wait, and gets the wait
 * going on or last over: the same object while it is the same one, so that the ring runs on undisturbed. It goes by
 * what is left going up, never by comparing it with a clock: it counts the player's own commands, and is only as fresh
 * as the last frame, which on a slow computer is long ago.
 */
export function followCannon(): (left: number, reload: number, now: number) => Cooldown | null {
  let last = 0;
  let wait: Cooldown | null = null;
  // The wait began with a shot only the player's game knows of so far.
  let unconfirmed = false;
  return (left, reload, now) => {
    const rose = left > last + RISE_MS;
    last = left;
    // A shot is first seen near its whole 200; one seen later than this waits for the server's answer.
    if (!rose || left < OWN_MS / 2) return wait;
    const confirms = unconfirmed && left > OWN_MS;
    unconfirmed = left <= OWN_MS;
    if (confirms) return wait;
    const until = now + left + (unconfirmed ? reload - OWN_MS : 0);
    wait = { from: until - reload, until };
    return wait;
  };
}

/** Whether the ring says when to fire: the cannon is in hand, in a mode that makes it wait. Its dial then says nothing. */
export const timesCannon = (suit: Pick<Suit, "reload" | "weapons" | "active">): boolean =>
  suit.reload > 0 && suit.weapons[suit.active]?.name === CANNON;
