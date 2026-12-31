// Our chat box: Y says to everyone and U to the team, typed in a box under our chat lines (Chat.tsx), in place of the
// game's own "say:" line, which it drew small and faint at the top of the screen. Pure: the screen asks chatBoxKey
// what a key does while the box is open, and sends what sayCommand gives it.

export type ChatAudience = "all" | "team";

/** The most bytes a line may take: the game's own chat stops there, and the server cuts anything longer. */
export const SAY_MAX_BYTES = 127;

const bytes = new TextEncoder();

/** The text cut to fit SAY_MAX_BYTES of UTF-8, never inside a character. */
export function fitSay(text: string): string {
  if (bytes.encode(text).length <= SAY_MAX_BYTES) return text;
  let fitted = "";
  let size = 0;
  for (const char of text) {
    size += bytes.encode(char).length;
    if (size > SAY_MAX_BYTES) break;
    fitted += char;
  }
  return fitted;
}

// Control characters: a line break would end the console command, and 1–4 are the game's chat colours.
// oxlint-disable-next-line no-control-regex -- matching control characters is the point
const CONTROL = /[\u0000-\u001f\u007f]/g;

/**
 * The console command that says the text: `say "…"`, or `say_team "…"`, with the text as one quoted argument (its
 * double quotes become single ones, which can't end it). Null for a line with nothing to say.
 */
export function sayCommand(text: string, audience: ChatAudience): string | null {
  const said = fitSay(text.replace(CONTROL, " ").replaceAll('"', "'").trim());
  if (!said) return null;
  return `${audience === "team" ? "say_team" : "say"} "${said}"`;
}

/** Who can hear a line, in the order Tab goes through them, and the command that says it to them. */
export interface Hearers<A extends string> {
  all: readonly A[];
  say: (text: string, to: A) => string | null;
}
/** Counter-Strike's, Half-Life's and Quake's. */
export const HEARERS: Hearers<ChatAudience> = { all: ["all", "team"], say: sayCommand };
/** Who hears it after the next Tab. */
export const nextHearer = <A extends string>({ all }: Hearers<A>, now: A): A =>
  all[(all.indexOf(now) + 1) % all.length]!;

/** What a key press does while the box is open: anything else types in it, and never reaches the game. */
export type ChatBoxAction = "send" | "close" | "switch" | "type" | "pick" | "next" | "back";

/**
 * `row`: the emoticons' row is open (packages/theme/src/emotes/row.ts), which has Tab and the arrows. Enter still sends. `held`: Shift, Ctrl,
 * Alt or Cmd is down, which leaves the arrows to the text (selecting it, or going to its start).
 */
export function chatBoxKey(code: string, row = false, held = false): ChatBoxAction {
  if (code === "Enter" || code === "NumpadEnter") return "send";
  if (code === "Escape") return "close";
  if (row) {
    if (code === "Tab") return "pick";
    if (!held && (code === "ArrowRight" || code === "ArrowDown")) return "next";
    if (!held && (code === "ArrowLeft" || code === "ArrowUp")) return "back";
  }
  // Tab switches between everyone and the team, and never moves the focus out of the box.
  if (code === "Tab") return "switch";
  return "type";
}
