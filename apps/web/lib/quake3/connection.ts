// How far a join has come, from what the engine tells the page: the connection's state (its connstate_t) and the lines
// of its console. Pure, so it is unit tested.

import { WRONG_PASSWORD } from "../game/serverPassword";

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

/** Asks the console why the engine left the server: it keeps the reason here for its own menu. */
export const ASK_REASON = "com_errorMessage";

/** Colours (^1) are for the game's fonts. */
const plain = (text: string) => text.replace(/\^[0-9]/g, "").trim();

/** The answer to ASK_REASON in a console line, or null when the line isn't one. It is '' when there was no reason. */
export function reasonIn(line: string): string | null {
  const answer = /^"com_errorMessage" is:"(.*?)(?:\^7"|"?$)/.exec(line);
  return answer ? plain(answer[1]!) : null;
}

/**
 * Why the server won't take this player, in a console line while joining, or null. The engine would go on asking, so
 * the page has to notice.
 */
export function refusalIn(line: string): string | null {
  const text = plain(line);
  if (/^Server is full\b/i.test(text)) return "The server is full.";
  if (/^Invalid password\b/i.test(text)) return WRONG_PASSWORD;
  return /^You are banned\b/i.test(text) ? "You are banned from this server." : null;
}

/** A reason as the page says it, for the ones the engine words for itself. */
export function endedBecause(reason: string): string {
  if (!reason) return "The game left the server.";
  const said = reason.replace(/^Server disconnected\s*-\s*/i, "");
  // The server tells everyone "<name> was kicked by ...", and the player the part after their name.
  const [, was, rest] = /^(was (?:kicked|banned) by|is banned)\b(.*)$/i.exec(said) ?? [];
  if (was) {
    return /^is/i.test(was) ? `You are banned from this server${rest}.` : `You were${was.slice(3)}${rest}.`;
  }
  if (/^invalid password\b/i.test(said)) return WRONG_PASSWORD;
  if (/timed out/i.test(reason)) return "The server stopped answering.";
  if (/\bwas kicked$/i.test(reason)) return "You were kicked from the server.";
  return said[0]!.toUpperCase() + said.slice(1) + (/[.!?]$/.test(said) ? "" : ".");
}
