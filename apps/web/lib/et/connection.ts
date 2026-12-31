// Why a join or a game ended, in words for the player. Most of it the engine tells with its state; that the server is
// full, or keeps the player out for a while, comes only as a line in the console, and the engine would go on asking. Pure,
// so it is unit tested.
import { WRONG_PASSWORD } from "../game/serverPassword";

/** What is over the game and how the player is, as the engine tells it with its state (web/page.c, WEB_SCREEN_*). */
export const SCREEN = { game: 1, menu: 2, console: 4, dead: 8, intermission: 16, following: 32 } as const;

export const OTHER_VERSION =
  "The server runs another version of the game than this page. Reload the page. If that doesn't help, the server has to " +
  "be updated.";
const KEPT_OUT = "You were kicked from this server, and it keeps you out for some minutes.";

/** The game has one word for both. A host's ban lasts, and a banned player hears this as soon as they are in. */
const KICKED = "You were kicked from the server. If it happens again as you join, the host has banned you.";

/** A line of the console without the server's time at its start and the colours (^1) of the game's fonts. */
const plain = (text: string): string =>
  text
    .replace(/^ *\d+ /, "")
    .replace(/\^[^^]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Why the server won't take this player, in a console line while joining, or null. */
export function refusalIn(line: string): string | null {
  const text = plain(line);
  if (/^Server is full\b/i.test(text)) return "The server is full.";
  return /^You have been kicked and are temporarily banned\b/i.test(text) ? KEPT_OUT : null;
}

/** The engine's own words, or the server's, by the first that fits. */
const REASONS: readonly (readonly [RegExp, string])[] = [
  [/^Invalid password\b/i, WRONG_PASSWORD],
  [/^You are banned\b/i, "You are banned from this server."],
  [/temporarily banned|^Invalid userinfo\b/i, KEPT_OUT],
  [/^Max Lives Enforcement\b/i, "You have no lives left in this round. Join again when the next one starts."],
  [/too many complaints/i, "You were kicked: too many teammates complained about you."],
  [/^player kicked$|\bkicked\b/i, KICKED],
  [/due to inactivity/i, "The server let you go, as you did nothing for a while."],
  [/mismatch|unpure client|validate pure client|packs are missing|required packages|official pak file/i, OTHER_VERSION],
  [/timed out/i, "The server stopped answering."],
  [/connections? per IP/i, "Too many players of your network are on this server."],
  [/^Server (?:quit|was killed)|^Server disconnected\b|^killserver$|^disconnected$/i, "The server ended the game."],
];

/** Why the game ended, from the message the engine gives with its state. */
export function endedBecause(message: string): string {
  const said = plain(message).replace(/^Server disconnected\s*-\s*/i, "");
  if (!said) return "The game left the server.";
  const known = REASONS.find(([words]) => words.test(said));
  if (known) return known[1];
  return said[0]!.toUpperCase() + said.slice(1) + (/[.!?]$/.test(said) ? "" : ".");
}
