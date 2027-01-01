// Emoticons in the chat (design/chat-emotes.html, B Characters): the texts that show as pictures, and each mode's own
// set of them. A line stays plain text on its way, so players in other clients read what was typed. Pure; the pictures
// are in art.ts. The games' chats and Nostalgia Server's page read the same line the same way with these.
import type {
  DOD_MODES,
  ET_MODES,
  GAME_MODES,
  HLDM_MODES,
  OPENARENA_MODES,
  QUAKE3_MODES,
} from "../../../protocol/src/modes.ts";

/** Every mode has a set: all of every game's. */
export type EmoteMode = (
  | typeof GAME_MODES
  | typeof QUAKE3_MODES
  | typeof HLDM_MODES
  | typeof DOD_MODES
  | typeof ET_MODES
  | typeof OPENARENA_MODES
)[number];

/** The moods, which every mode has, by the ways to type them: the first is the one a pick from the row puts in. */
export const MOODS = {
  smile: [":)", ":-)"],
  grin: [":D", ":-D", ":d"],
  wink: [";)", ";-)"],
  tongue: [":P", ":-P", ":p", ":-p"],
  laugh: ["xD", "XD", "xd"],
  sad: [":(", ":-("],
  cry: [":'("],
  wow: [":O", ":-O", ":o", ":-o"],
  angry: [">:("],
  cool: ["B)", "B-)"],
} as const satisfies Record<string, readonly string[]>;
export type Mood = keyof typeof MOODS;
export const MOOD_NAMES = Object.keys(MOODS) as Mood[];

/** Day of Defeat's own pictures, the same in every mode of it. */
const DAY_OF_DEFEAT = ["grenade", "medal", "dogtags", "tank", "ping", "radio", "boots", "letter"] as const;

/** Each mode's own pictures, typed as `:bomb:`. A name another mode has stays text here. */
export const NAMED = {
  classic: ["bomb", "defuse", "headshot", "flash"],
  zombie: ["brains", "bite", "nemesis", "cure"],
  war3: ["magic", "potion", "sword", "frost"],
  csdm: ["respawn", "ammo", "knife", "headshot"],
  gungame: ["levelup", "knife", "crown", "steal"],
  td: ["turret", "crystal", "portal", "coins"],
  q3ffa: ["rocket", "rail", "quad", "gib"],
  q3tdm: ["rocket", "armor", "quad", "cover"],
  q3duel: ["gg", "rail", "mega", "clock"],
  q3ctf: ["flag", "capture", "rocket", "defend"],
  hlffa: ["crowbar", "zap", "medkit", "alien"],
  hltdm: ["crowbar", "medkit", "battery", "cover"],
  hlinstagib: ["beam", "zap", "gib", "charge"],
  hllms: ["heart", "skull", "medkit", "last"],
  hlctf: ["flag", "capture", "satchel", "jump"],
  dodobj: DAY_OF_DEFEAT,
  dodtdm: DAY_OF_DEFEAT,
  dodsnipers: DAY_OF_DEFEAT,
  dodrealism: DAY_OF_DEFEAT,
  etobj: ["tank", "radio", "medkit", "ammo"],
  oaffa: ["rocket", "quad", "gib", "nail"],
  oaduel: ["gg", "rematch", "mega", "clock"],
  oatdm: ["armor", "cover", "help", "fist"],
  oactf: ["flag", "capture", "defend", "boost"],
  oaelim: ["last", "eyes", "bell", "grave"],
} as const satisfies Record<EmoteMode, readonly string[]>;
export const EMOTE_MODES = Object.keys(NAMED) as EmoteMode[];

/** The set of a server's mode. One we don't know has Classic's. */
export const emoteModeOf = (mode: string | undefined): EmoteMode =>
  EMOTE_MODES.find((known) => known === mode) ?? "classic";

export type NamedEmote = (typeof NAMED)[EmoteMode][number];
export type EmoteName = Mood | NamedEmote;

export const isMood = (name: EmoteName): name is Mood => name in MOODS;
/** What a player types for a picture. */
export const codeOf = (name: EmoteName): string => (isMood(name) ? MOODS[name][0] : `:${name}:`);
/** A mode's pictures: its own first, then the moods. */
export const emotesOf = (mode: EmoteMode): readonly EmoteName[] => [...NAMED[mode], ...MOOD_NAMES];

type Reader = { codes: ReadonlyMap<string, EmoteName>; word: RegExp; each: RegExp };
const readers = new Map<EmoteMode, Reader>();

function readerOf(mode: EmoteMode): Reader {
  const known = readers.get(mode);
  if (known) return known;
  const codes = new Map<string, EmoteName>();
  for (const name of NAMED[mode]) codes.set(codeOf(name), name);
  for (const mood of MOOD_NAMES) for (const code of [...MOODS[mood], `:${mood}:`]) codes.set(code, mood);
  // The longest first, so that ">:(" isn't read as ">" and ":(".
  const any = [...codes.keys()]
    .sort((a, b) => b.length - a.length)
    .map((code) => code.replace(/[()]/g, "\\$&"))
    .join("|");
  const reader = { codes, word: new RegExp(`^((?:${any})+)([.,!?]*)$`), each: new RegExp(any, "g") };
  readers.set(mode, reader);
  return reader;
}

/** "(plan B)" ends a bracket, and isn't a face in sunglasses. */
const closesBracket = (word: string, before: string): boolean =>
  /^B-?\)/.test(word) && before.lastIndexOf("(") > before.lastIndexOf(")");

export type EmotePart = string | { name: EmoteName; code: string };

/**
 * A line in runs of text and pictures. Only whole words turn into pictures, several codes in a row and a full stop
 * after them included, so addresses, paths, times and scores stay as they are.
 */
export function emoteParts(text: string, mode: EmoteMode): EmotePart[] {
  const { codes, word: whole, each } = readerOf(mode);
  const parts: EmotePart[] = [];
  let run = "";
  let before = "";
  for (const word of text.split(/(\s+)/)) {
    const [, found, rest = ""] = whole.exec(word) ?? [];
    if (found && !closesBracket(word, before)) {
      if (run) parts.push(run);
      for (const [code] of found.matchAll(each)) parts.push({ name: codes.get(code)!, code });
      run = rest;
      // A face's bracket opens and closes nothing.
      before += rest;
    } else {
      run += word;
      before += word;
    }
  }
  if (run) parts.push(run);
  return parts;
}
