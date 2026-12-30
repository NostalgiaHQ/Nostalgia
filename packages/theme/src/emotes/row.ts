// The row of pictures over the chat box while a player types a ":" (design/chat-emotes.html, the row): what it offers,
// which one is marked, and the line with the marked one put in. Pure: whoever has the chat box keeps the line and asks
// these.
import { codeOf, type EmoteMode, type EmoteName, emotesOf } from "./codes.ts";

/** Pictures the row shows at once. The marker takes it along to the rest. */
export const ROW_SIZE = 6;

export type EmoteHints = {
  /** Where the ":" is. */
  from: number;
  found: readonly EmoteName[];
};

/**
 * What the word at the caret may become: a ":" on its own offers every picture of the mode, and letters after it the
 * ones whose name starts so. Null when the word isn't one, or is a finished code (":D").
 */
export function emoteHints(text: string, caret: number, mode: EmoteMode): EmoteHints | null {
  if (/^\S/.test(text.slice(caret))) return null;
  const letters = /(?:^|\s):([a-z]*)$/.exec(text.slice(0, caret))?.[1];
  if (letters === undefined) return null;
  const found = emotesOf(mode).filter((name) => name.startsWith(letters));
  return found.length ? { from: caret - letters.length - 1, found } : null;
}

/** The marker one along, from the last picture to the first and back. */
export const moveMark = (mark: number, by: 1 | -1, count: number): number => (mark + by + count) % count;

/** The pictures the row shows with the one at `mark` marked, and where in the whole list they start. */
export function rowAt(found: readonly EmoteName[], mark: number): { start: number; shown: readonly EmoteName[] } {
  const start = Math.max(0, mark - ROW_SIZE + 1);
  return { start, shown: found.slice(start, start + ROW_SIZE) };
}

/**
 * The line with `name`'s code in place of what was typed for it, and a space after; as it was when that doesn't fit the
 * game's chat.
 */
export function withEmote(
  text: string,
  caret: number,
  { from }: EmoteHints,
  name: EmoteName,
  fits: (text: string) => boolean,
): { text: string; caret: number } {
  const start = `${text.slice(0, from)}${codeOf(name)} `;
  const next = start + text.slice(caret).replace(/^ /, "");
  return fits(next) ? { text: next, caret: start.length } : { text, caret };
}
