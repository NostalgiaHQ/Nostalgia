// Why a join or a game ended, from the lines of the engine's console. Pure, so it is unit tested. How far a join has come
// is lib/shared/connection.ts's.

import { WRONG_PASSWORD } from "../game/serverPassword";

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

/** The map the engine has no file of, when that is why it left the server (CM_LoadMap); otherwise null. */
export const missingMapIn = (reason: string): string | null =>
  /^Couldn't load maps\/([^/]+)\.bsp$/i.exec(reason)?.[1]?.toLowerCase() ?? null;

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
