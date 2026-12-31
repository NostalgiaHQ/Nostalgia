// Reads the texts of an ET: Legacy server: colours, letters outside ASCII, info strings, quoted words.

// Colours: a caret and nearly any character. The game writes a letter outside ASCII, and % ; " in a chat, as \u{number}.
const COLOUR = /\^[^^]/g;
/** Marks for the game's translators, left in a few of the server's lines. */
const TRANSLATED = /\[lo[nf]\]/g;
const LETTER = /\\u\{(\d{1,7})\}/g;
// oxlint-disable-next-line no-control-regex -- matching control characters is the point
const CONTROL = /[\u0000-\u001f\u007f]+/g;

/** Letters the game wrote by their numbers, written out. */
const letters = (text: string): string =>
  text.replace(LETTER, (_, number: string) => {
    const code = Number(number);
    return code >= 32 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });

/** A name or a line as one reads it: without colours and control characters. */
export const plain = (text: string): string =>
  letters(text).replace(TRANSLATED, "").replace(CONTROL, " ").replace(COLOUR, "").replace(/ +/g, " ").trim();

/** The game's own texts have * for a new line. The lines that say something, without colours. */
export const linesOf = (text: string): string[] =>
  letters(text)
    .split(/[*\n]/)
    .map(plain)
    .filter((line) => line !== "" && line !== "No Text Supplied");

const bytes = new TextEncoder();
/** A chat text for the server: letters outside ASCII and the characters it would change go by their numbers. */
export function escapeText(text: string): string {
  let made = "";
  for (const char of text.replace(CONTROL, " "))
    made += /[;%"]/.test(char) || char > "\u007e" ? `\\u{${char.codePointAt(0)}}` : char;
  return made;
}
export const byteLength = (text: string): number => bytes.encode(text).length;

/** An info string, \key\value\key\value. The first backslash may be missing. */
export function readInfo(text: string): Readonly<Record<string, string>> {
  const parts = text.replace(/^\\/, "").split("\\");
  const info: Record<string, string> = Object.create(null);
  for (let i = 0; i + 1 < parts.length; i += 2) info[parts[i]!.toLowerCase()] = parts[i + 1]!;
  return info;
}

/** A whole number out of a text, or `otherwise` for one that isn't a number. */
export function whole(text: string | undefined, otherwise = 0): number {
  const number = Number.parseInt(text ?? "", 10);
  return Number.isFinite(number) ? number : otherwise;
}

/** The words of a command, a quoted part as one. A quote that isn't closed goes to the end. */
export function words(text: string): string[] {
  const found: string[] = [];
  for (const [, quoted, bare] of text.matchAll(/"([^"]*)(?:"|$)|([^\s"]+)/g)) found.push(quoted ?? bare ?? "");
  return found;
}

/** The words of a command as whole numbers. */
export const numbersOf = (list: readonly string[]): number[] => list.map((word) => whole(word));
