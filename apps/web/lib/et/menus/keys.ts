// The keys of the menus: digits pick a row or a card, letters are the original's. Pure, so it is unit tested.

type Pressed = Pick<KeyboardEvent, "code" | "key" | "ctrlKey" | "metaKey" | "altKey">;

const digitAt = (code: string): string | undefined => /^(?:Digit|Numpad)(\d)$/.exec(code)?.[1];
const letterAt = (code: string): string | undefined => /^Key([A-Z])$/.exec(code)?.[1];
const NAMES: Readonly<Record<string, string>> = { NumpadEnter: "Enter", Comma: ",", Period: "." };

/** What a menu calls the key at a place of the keyboard (KeyboardEvent.code). */
export const nameAt = (code: string): string => digitAt(code) ?? letterAt(code) ?? NAMES[code] ?? code;

/**
 * What a key is to a menu: "1", "K", "F1", "Enter", "Backspace", "," and so on. All by its place, as the game's own keys
 * go (../keys.ts): by what is printed on it, the key that walks forward on a French keyboard would open the fireteam's
 * list. Null: with Ctrl, Alt or Command it is the browser's.
 */
export function menuKey({ code, key, ctrlKey, metaKey, altKey }: Pressed): string | null {
  if (ctrlKey || metaKey || altKey) return null;
  const name = nameAt(code);
  return name === code ? key : name;
}

/**
 * What a key picks in a list of calls: its digit, or the letter the row shows. That one goes by what is printed on the
 * key, and by its place where the layout is of another alphabet.
 */
export function rowKey({ code, key }: Pick<Pressed, "code" | "key">): string {
  const digit = digitAt(code);
  if (digit) return digit;
  return /^[a-z]$/i.test(key) ? key.toUpperCase() : (letterAt(code) ?? "");
}

/** Where the arrows go in a row of choices, around its ends; null for any other key. */
export function arrowTo(key: string, at: number, count: number): number | null {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[key];
  if (step === undefined || count === 0) return null;
  return (at + step + count) % count;
}
