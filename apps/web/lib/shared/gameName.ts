// A player's name as an id Tech 3 game takes it. The game sends it between backslashes and its console reads it between
// quotes, so neither can be in it, and its fonts and servers take only ASCII: letters beyond that become their plain form
// first, or "Jürgen" would play as "Jrgen". Pure, so it is unit tested.

/** Letters that are not a plain one with a mark. */
const PLAIN: Readonly<Record<string, string>> = {
  ß: "ss",
  ẞ: "SS",
  æ: "ae",
  Æ: "Ae",
  œ: "oe",
  Œ: "Oe",
  ø: "o",
  Ø: "O",
  đ: "d",
  Đ: "D",
  ð: "d",
  Ð: "D",
  þ: "th",
  Þ: "Th",
  ł: "l",
  Ł: "L",
  ħ: "h",
  Ħ: "H",
  ŧ: "t",
  Ŧ: "T",
  ı: "i",
};

/** "Žygis" is "Zygis", and "Łukasz" is "Lukasz". Other alphabets' letters stay as they are. */
export const plainLetters = (text: string): string =>
  text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\x20-\x7e]/g, (letter) => PLAIN[letter] ?? letter);

/** The name of at most `longest` letters, or null when nothing but `colours` (^1) is left of it. */
export function nameInGame(text: string, longest: number, colours: RegExp): string | null {
  const name = plainLetters(text)
    .replace(/[^\x20-\x7e]|[\\";%]/g, "")
    .replace(/ +/g, " ")
    .trim()
    .slice(0, longest)
    .trim();
  return name.replace(colours, "").trim() ? name : null;
}
