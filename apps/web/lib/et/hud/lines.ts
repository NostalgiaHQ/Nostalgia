// The server's commands to the page, each read into what it says.
import { words, numbersOf, plain, whole } from "./text";
import { type Skill, SKILLS } from "./skills";
import { COUNTED } from "./weapons";

/** A player in the scores. */
export interface Score {
  client: number;
  xp: number;
  /** Null: still joining. */
  ping: number | null;
  minutes: number;
  carries: boolean;
  ready: boolean;
  bot: boolean;
  /** Null: lives are not counted. -1: out for good. */
  lives: number | null;
}

/** What somebody did with one weapon. `counted`: its number among the 28 the server counts. */
export interface Count {
  counted: number;
  shots: number;
  hits: number;
  kills: number;
  deaths: number;
  heads: number;
}
/** A player's own numbers, from the server's sgstats. */
export interface Statistics {
  client: number;
  weapons: readonly Count[];
  damage: number;
  taken: number;
  gibs: number;
  assists: number;
  ownKills: number;
  teamKills: number;
  /** XP of this match in each skill. */
  skills: Readonly<Partial<Record<Skill, number>>>;
}
/** Where somebody hit, and their shots with each weapon: imws at the end of a match. */
export interface Hits {
  head: number;
  arms: number;
  body: number;
  legs: number;
  weapons: readonly Count[];
}
export interface Deeds {
  kills: number;
  assists: number;
  deaths: number;
  gibs: number;
  ownKills: number;
  teamKills: number;
}

/** Who hears it. */
export type Audience = "all" | "side" | "fireteam";

/** What the fireteam's questions are about. */
export type Question = "apply" | "invite" | "propose" | "private" | "make" | "join" | "complain";
export type Answer = "sent" | "refused" | "approved" | "answered";

export type Line =
  | {
      is: "chat";
      from: number;
      to: Audience;
      /** Said to everybody only; else the player's number tells it. */
      name: string;
      text: string;
      at: readonly number[] | null;
    }
  | {
      is: "call";
      from: number;
      to: Audience;
      id: string;
      random: number;
      recording: number;
      own: string;
      at: readonly number[] | null;
      silent: boolean;
    }
  | { is: "centre"; text: string }
  | { is: "news"; text: string; kind: number }
  | { is: "banner"; text: string }
  | { is: "gain"; skill: Skill; points: number; reason: string }
  | { is: "spotted"; numbers: readonly number[] }
  | { is: "classes"; numbers: readonly number[] }
  | { is: "scores"; first: boolean; axis: number; allies: number; list: readonly Score[] }
  | { is: "statistics"; statistics: Statistics }
  | { is: "deeds"; first: boolean; list: readonly Deeds[] }
  | { is: "minutes"; list: readonly { axis: number; allies: number; played: number }[] }
  | { is: "accuracy"; list: readonly { accuracy: number; heads: number }[] }
  | { is: "hits"; hits: Hits }
  | { is: "question"; about: Question; client: number; by: number }
  | { is: "answer"; about: Question; answer: Answer }
  | { is: "start"; chosen: number; place: number; real: number }
  | { is: "restart" }
  /** What Nostalgia Server tells an admin's page (admin.ts). */
  | { is: "admin"; text: string };

/**
 * What is said to everybody comes with its sender, "^7name^7: ^2text". A name may have a colon in it too, so a plain one
 * parts them only where the server's own is missing.
 */
function splitChat(said: string): { name: string; text: string } {
  const found = /^(.*?)\^7: \^.(.*)$/s.exec(said) ?? /^(.*?): (.*)$/s.exec(said);
  return found ? { name: plain(found[1]!), text: plain(found[2]!) } : { name: "", text: plain(said) };
}
/** The colour the server puts before what is said to a fireteam. To the side it is ^5. */
const TO_FIRETEAM = "^3";

const SCORE = 7;
const POWERS = (1 << 5) | (1 << 6);
function readScores(numbers: readonly number[]): Score[] {
  const list: Score[] = [];
  for (let at = 0; at + SCORE <= numbers.length; at += SCORE) {
    const [client, xp, ping, minutes, powers, bits, lives] = numbers.slice(at, at + SCORE) as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    list.push({
      client,
      xp,
      ping: ping < 0 ? null : ping,
      minutes: Math.max(0, minutes),
      carries: (powers & POWERS) !== 0,
      ready: (bits & 1) !== 0,
      bot: (bits & 2) !== 0,
      lives: lives === -1 ? null : lives === -2 ? -1 : lives,
    });
  }
  return list;
}

/** `<player> <rounds> <weapons' bits> {hits shots kills deaths heads}… {ten numbers} <skills' bits> {XP}…` */
export function readStatistics(numbers: readonly number[]): Statistics {
  const [client = -1, , bits = 0] = numbers;
  let at = 3;
  const next = () => numbers[at++] ?? 0;
  const weapons: Count[] = [];
  for (let counted = 0; counted < COUNTED.length; counted++) {
    if (((bits >>> counted) & 1) === 0) continue;
    const [hits, shots, kills, deaths, heads] = [next(), next(), next(), next(), next()] as const;
    weapons.push({ counted, shots, hits, kills, deaths, heads });
  }
  const more = weapons.length ? Array.from({ length: 10 }, next) : [];
  const [damage = 0, taken = 0, , , gibs = 0, assists = 0, ownKills = 0, teamKills = 0] = more;
  const mask = next();
  const skills: Partial<Record<Skill, number>> = {};
  SKILLS.forEach((skill, i) => {
    if ((mask >>> i) & 1) skills[skill] = next();
  });
  return { client, weapons, damage, taken, gibs, assists, ownKills, teamKills, skills };
}

const groups = <T>(numbers: readonly number[], size: number, read: (group: readonly number[]) => T): T[] =>
  Array.from({ length: Math.floor(numbers.length / size) }, (_, i) => read(numbers.slice(i * size, (i + 1) * size)));

const readDeeds = ([
  kills = 0,
  assists = 0,
  deaths = 0,
  gibs = 0,
  ownKills = 0,
  teamKills = 0,
]: readonly number[]): Deeds => ({
  kills,
  assists,
  deaths,
  gibs,
  ownKills,
  teamKills,
});

const readHits = ([head = 0, arms = 0, body = 0, legs = 0, ...rest]: readonly number[]): Hits => ({
  head,
  arms,
  body,
  legs,
  weapons: groups(rest, 3, ([shots = 0, hits = 0, kills = 0]) => ({ shots, hits, kills, deaths: 0, heads: 0 }))
    .map((count, counted) => ({ counted, ...count }))
    .filter(({ shots, hits, kills }) => shots + hits + kills > 0),
});

const QUESTIONS: Readonly<Record<string, Question>> = {
  application: "apply",
  invitation: "invite",
  proposition: "propose",
  aft: "private",
  aftc: "make",
  aftj: "join",
  complaint: "complain",
};
const ANSWERS: readonly Answer[] = ["sent", "refused", "approved", "answered"];
/** Of these the server asks with -1, and tells with -2 that it has the answer. */
const PLAIN: ReadonlySet<Question> = new Set(["private", "make", "join"]);

function readQuestion(about: Question, [client = -1, by = -1]: readonly number[]): Line | null {
  if (PLAIN.has(about))
    return client === -1 ? { is: "question", about, client: -1, by: -1 } : { is: "answer", about, answer: "answered" };
  if (client >= 0) return { is: "question", about, client, by };
  const answer = ANSWERS[-client - 1];
  return answer ? { is: "answer", about, answer } : null;
}

const CALLS: Readonly<Record<string, Audience>> = {
  vchat: "all",
  vtchat: "side",
  vbchat: "fireteam",
};

/** What a command of the server says, or null for one the HUD has no use for. */
export function readLine(command: string): Line | null {
  const [name = "", ...rest] = words(command);
  const [first = ""] = rest;
  const about = QUESTIONS[name];
  if (about) return readQuestion(about, numbersOf(rest));
  const to = CALLS[name];
  if (to) {
    const [silent, from, id = "", ...more] = rest;
    // Those to a side also say where the caller is.
    const at = to === "all" ? null : numbersOf(more.splice(0, 3));
    return {
      is: "call",
      from: whole(from, -1),
      to,
      id,
      at,
      random: Number(more[0]) || 0,
      recording: whole(more[1], -1),
      own: plain(more[2] ?? ""),
      silent: whole(silent) !== 0,
    };
  }
  switch (name) {
    case "chat":
      return { is: "chat", to: "all", from: whole(rest[1], -1), at: null, ...splitChat(first) };
    case "tchat":
      return {
        is: "chat",
        to: first.startsWith(TO_FIRETEAM) ? "fireteam" : "side",
        from: whole(rest[1], -1),
        at: numbersOf(rest.slice(2, 5)),
        name: "",
        text: plain(first),
      };
    case "cp":
      return { is: "centre", text: plain(first) };
    case "cpm":
      return { is: "news", text: plain(first), kind: whole(rest[1], 4) };
    case "bp":
      return { is: "banner", text: plain(first) };
    case "xpgain": {
      const skill = SKILLS[whole(first, -1)];
      return skill ? { is: "gain", skill, points: Number(rest[1]) || 0, reason: plain(rest[2] ?? "") } : null;
    }
    case "entnfo":
      return { is: "spotted", numbers: numbersOf(rest) };
    case "web_spotted":
      return { is: "classes", numbers: numbersOf(rest) };
    case "sc0": {
      const [axis = 0, allies = 0, , ...list] = numbersOf(rest);
      return { is: "scores", first: true, axis, allies, list: readScores(list) };
    }
    case "sc1":
      return { is: "scores", first: false, axis: 0, allies: 0, list: readScores(numbersOf(rest.slice(1))) };
    case "gstats":
    case "ws":
      return { is: "statistics", statistics: readStatistics(numbersOf(rest)) };
    case "impkd0":
    case "impkd1":
      return { is: "deeds", first: name === "impkd0", list: groups(numbersOf(rest), 7, readDeeds) };
    case "impt":
      return {
        is: "minutes",
        // It comes in milliseconds.
        list: groups(numbersOf(rest), 3, (times) => {
          const [axis = 0, allies = 0, played = 0] = times.map((ms) => Math.floor(ms / 60_000));
          return { axis, allies, played };
        }),
      };
    case "imwa":
      return {
        is: "accuracy",
        list: groups(rest.map(Number), 2, ([accuracy = 0, heads = 0]) => ({ accuracy, heads })),
      };
    case "imws":
      return { is: "hits", hits: readHits(numbersOf(rest)) };
    case "getspawnpt":
      return { is: "start", chosen: whole(first), place: whole(rest[1], -1), real: whole(rest[2], -1) };
    case "map_restart":
      return { is: "restart" };
    case "oa":
      return { is: "admin", text: first };
    default:
      return null;
  }
}
