// Which keys our screens take from Day of Defeat, and what each does. Pure: the screen asks `routeFrontKey`; keys it
// doesn't take go on to the game (engine/startup.ts binds those).
//
//   Tab (hold) scoreboard · M the whole map · L how close the small map is · Y and U our chat box
//   , class · . team · X, V, B the menus of calls · F2, or ~ for admins, the admin command bar
//   K asks for a vote kick, while its button shows (dead, spectating or with the scoreboard up); it is voice otherwise
//   Space watches the next man while we have no body; it is a jump otherwise
//   1–0 pick in an open menu · Esc closes it, or pauses when none is open · Shift+F or F8 the FPS counter
import { digitOf } from "../../shared/keys";
import type { Role } from "../match/admin";
import { isFpsKey, type KeyResult } from "../match/keys";
import { keyAllowed } from "../match/menu";
import type { Menu } from "../match/state";
import { VOTE_KICK_COMMAND } from "../match/voteKick";
import { type ClassPicker, RANDOM_CLASS } from "./classes";
import { VOICE_MENUS, type VoiceMenu } from "./voices";

/** The page's own menu that is open: the side, the class, or calls. */
export type FrontMenu = { kind: "team" } | { kind: "class"; picker: ClassPicker } | { kind: "voice"; menu: VoiceMenu };

export type FrontKeys = {
  /** A plugin's menu, which goes before ours. */
  menu: Menu | null;
  front: FrontMenu | null;
  /** Our role on a server that runs Nostalgia Server's admins; null elsewhere. */
  admin: Role | null;
  /** The vote kick button shows, ready to press. */
  voteKick: boolean;
  alive: boolean;
  mapOpen: boolean;
};

export type FrontKeyResult = Pick<
  KeyResult,
  "take" | "commands" | "closeMenu" | "scoreboard" | "chat" | "pause" | "admin" | "fps"
> & {
  /** Opens one of our menus, or closes the open one. */
  front?: FrontMenu | null;
  map?: "toggle" | "zoom" | "close";
};

/** The sides as the team menu numbers them, and what each sends. */
export const TEAM_KEYS = [
  { key: 1, command: "jointeam 1" },
  { key: 2, command: "jointeam 2" },
  { key: 3, command: "jointeam 5" },
  { key: 4, command: "jointeam 3" },
] as const;

const VOICE_KEYS: Readonly<Record<string, VoiceMenu>> = { KeyX: 1, KeyV: 2, KeyB: 3 };

/** What key `digit` (10 for 0) does in one of our menus: its commands, or none where it picks nothing. */
export function pickIn(front: FrontMenu, digit: number): string[] | null {
  switch (front.kind) {
    case "team": {
      const side = TEAM_KEYS.find(({ key }) => key === digit);
      return side ? [side.command] : null;
    }
    case "class": {
      const choice = front.picker.choices.find(({ key }) => key === digit);
      return choice && !choice.shut ? [choice.command] : null;
    }
    case "voice": {
      const said = VOICE_MENUS[front.menu].calls[digit - 1];
      return said ? [said.command] : null;
    }
  }
}

const PRESSED: Readonly<Record<string, FrontKeyResult>> = {
  KeyM: { take: true, map: "toggle" },
  KeyL: { take: true, map: "zoom" },
  Comma: { take: true, commands: ["changeclass"] },
  Period: { take: true, commands: ["changeteam"] },
};

export function routeFrontKey(code: string, down: boolean, ctx: FrontKeys, shift = false): FrontKeyResult {
  // The game's console stays shut, as in Counter-Strike.
  if (code === "Backquote")
    return down && ctx.admin !== null && ctx.admin !== "none" ? { take: true, admin: true } : { take: true };
  if (isFpsKey(code, shift)) return down ? { take: true, fps: true } : { take: true };
  if (code === "KeyY" || code === "KeyU")
    return down ? { take: true, chat: code === "KeyY" ? "all" : "team" } : { take: true };
  if (code === "Tab") return { take: true, scoreboard: down };
  if (code === "F2" && ctx.admin !== null) return down ? { take: true, admin: true } : { take: true };

  const digit = digitOf(code);
  const ours = code in PRESSED || code in VOICE_KEYS;
  if (!down) return { take: ours || (digit !== null && (ctx.menu !== null || ctx.front !== null)) };
  if (ctx.menu) {
    if (code === "Escape") return { take: true, closeMenu: true };
    if (digit !== null)
      return keyAllowed(ctx.menu.keys, digit)
        ? { take: true, commands: [`menuselect ${digit}`], closeMenu: true }
        : { take: true };
  } else if (ctx.front) {
    if (code === "Escape") return { take: true, front: null };
    if (code === "KeyR" && ctx.front.kind === "class") return { take: true, commands: [RANDOM_CLASS], front: null };
    if (digit !== null) {
      const commands = pickIn(ctx.front, digit);
      return commands ? { take: true, commands, front: null } : { take: true };
    }
  }
  if (code === "Escape") return ctx.mapOpen ? { take: true, map: "close" } : { take: true, pause: true };
  if (code === "KeyK" && ctx.voteKick) return { take: true, commands: [VOTE_KICK_COMMAND] };
  if (code === "Space" && !ctx.alive) return { take: true, commands: ["follownext 0"] };
  const voice = VOICE_KEYS[code];
  if (voice) {
    const open = ctx.front?.kind === "voice" && ctx.front.menu === voice;
    return { take: true, ...(ctx.alive ? { front: open ? null : { kind: "voice", menu: voice } } : {}) };
  }
  return PRESSED[code] ?? { take: false };
}
