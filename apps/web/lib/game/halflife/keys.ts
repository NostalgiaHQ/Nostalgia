// Which keys the suit's screens take from Half-Life, and what each does. Pure: the screen asks `routeSuitKey`; keys it
// doesn't take go on to the game.
//
//   Tab (hold) scoreboard · Y and U our chat box · F2, or ~ for admins, the admin command bar
//   K asks for a vote kick, while its button shows (dead, spectating or with the scoreboard up); it is voice otherwise
//   G drops the flag we carry; it is the game's own otherwise
//   1–0 pick in an open plugin menu · Esc closes it, or pauses when none is open · Shift+F or F8 the FPS counter
import type { Role } from "../match/admin";
import { digitOf } from "../../shared/keys";
import { isFpsKey, type KeyResult } from "../match/keys";
import { keyAllowed } from "../match/menu";
import type { Menu } from "../match/state";
import { VOTE_KICK_COMMAND } from "../match/voteKick";

/** Capture the Flag's command to let go of the flag (nostalgia_ctf.sma). */
export const DROP_FLAG_COMMAND = "dropflag";

export type SuitKeys = {
  menu: Menu | null;
  /** Our role on a server that runs Nostalgia Server's admins; null elsewhere. */
  admin: Role | null;
  /** The vote kick button shows, ready to press. */
  voteKick: boolean;
  /** We carry a flag. */
  carrying: boolean;
};

export type SuitKeyResult = Pick<
  KeyResult,
  "take" | "commands" | "closeMenu" | "scoreboard" | "chat" | "pause" | "admin" | "fps"
>;

export function routeSuitKey(code: string, down: boolean, ctx: SuitKeys, shift = false): SuitKeyResult {
  // The game's console stays shut, as in Counter-Strike.
  if (code === "Backquote")
    return down && ctx.admin !== null && ctx.admin !== "none" ? { take: true, admin: true } : { take: true };
  if (isFpsKey(code, shift)) return down ? { take: true, fps: true } : { take: true };
  if (code === "KeyY" || code === "KeyU")
    return down ? { take: true, chat: code === "KeyY" ? "all" : "team" } : { take: true };
  if (code === "Tab") return { take: true, scoreboard: down };
  if (code === "F2" && ctx.admin !== null) return down ? { take: true, admin: true } : { take: true };
  const digit = digitOf(code);
  if (!down) return { take: ctx.menu !== null && digit !== null };
  if (ctx.menu) {
    if (code === "Escape") return { take: true, closeMenu: true };
    if (digit === null) return { take: false };
    if (!keyAllowed(ctx.menu.keys, digit)) return { take: true };
    return { take: true, commands: [`menuselect ${digit}`], closeMenu: true };
  }
  if (code === "Escape") return { take: true, pause: true };
  if (code === "KeyK" && ctx.voteKick) return { take: true, commands: [VOTE_KICK_COMMAND] };
  if (code === "KeyG" && ctx.carrying) return { take: true, commands: [DROP_FLAG_COMMAND] };
  return { take: false };
}
