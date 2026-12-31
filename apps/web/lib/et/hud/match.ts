// The match as the page knows it, from what the engine tells: pure steps from one state to the next, each for one of the
// engine's hooks (link.ts). The parts of the HUD are made out of it (own.ts, radar.ts, goals.ts …).
import { type AdminSeen, NO_ADMIN, withAdminLine } from "../../shared/adminSeen";
import { type Side, sideOf, startGrenades } from "./classes";
import {
  CS,
  type Fireteam,
  fireteams,
  MAX_PLAYERS,
  type Player,
  readPlayer,
  readThresholds,
  type Spot,
  spots,
  type Start,
  starts,
  type Strings,
} from "./config";
import type { Answer, Audience, Deeds, Hits, Line, Question, Score, Statistics } from "./lines";
import type { GameMap } from "./map";
import type { MapName } from "./maps";
import { type Marks, NO_MARKS } from "./marks";
import { type HudNumbers, isWaiting, type Place } from "./numbers";
import { pickupOf } from "./pickup";
import { type Levels, NO_LEVELS, type Skill } from "./skills";
import { shared } from "./source";
import { readSpotted, type Spotted, withClasses } from "./spotted";
import { plain, readInfo, whole } from "./text";
import type { VoiceLists } from "./voiceList";
import { inBits, WP } from "./weapons";

interface Happened {
  /** Each has its own, growing with every one. */
  key: number;
  /** The server's time: BEFORE_TIME until the map's first picture tells it, LONG_AGO on a map before. */
  at: number;
}
/**
 * The server's time starts over with each map, so that of another map says nothing on this one. What comes with a map's
 * first picture comes before its numbers, and counts from them.
 */
const LONG_AGO = -Infinity;
const BEFORE_TIME = 0;
export interface Death extends Happened {
  means: number;
  who: number;
  /** -1: nobody. */
  by: number;
  head: boolean;
}
export interface News extends Happened {
  /** PM_*. */
  kind: number;
  state: number;
  text: string;
}
export interface Gain extends Happened {
  skill: Skill;
  points: number;
  reason: string;
}
export interface Promotion extends Happened {
  /** Null: a new rank. */
  skill: Skill | null;
  level: number;
}
export interface Said extends Happened {
  /** -1: the server itself. */
  from: number;
  name: string;
  to: Audience;
  text: string;
  /** The call's name in the game, or null for what was typed. */
  call: string | null;
  /** Which of a call's sayings: a share, or its number if that is not -1. */
  random: number;
  recording: number;
  place: Place | null;
}
export interface Words extends Happened {
  text: string;
}
export interface Asked extends Happened {
  about: Question;
  client: number;
  by: number;
  /** What the player has said. */
  said: "yes" | "no" | null;
}
export interface Answered extends Happened {
  about: Question;
  answer: Answer;
}

/** What the server tells at the end, by the players' numbers. */
export interface EndNumbers {
  deeds: ReadonlyMap<number, Deeds>;
  minutes: ReadonlyMap<number, { axis: number; allies: number; played: number }>;
  accuracy: ReadonlyMap<number, { accuracy: number; heads: number }>;
  hits: ReadonlyMap<number, Hits>;
  /** Whose hits were asked for, in order: the answer doesn't say it. */
  asked: readonly number[];
}

export interface Match {
  /** The server's time as last told. */
  time: number;
  numbers: HudNumbers | null;
  /** When what is under the crosshair was last worked on: its value (hintValue) rose. */
  worked: number;
  marks: Marks;
  map: GameMap | null;
  strings: Strings;
  rules: Readonly<Record<string, string>>;
  players: ReadonlyMap<number, Player>;
  starts: readonly Start[];
  spots: readonly Spot[];
  fireteams: readonly Fireteam[];
  thresholds: Readonly<Record<Skill, readonly number[]>>;
  /** The levels players had when the map began. */
  began: ReadonlyMap<number, Levels>;
  spotted: { at: number; list: readonly Spotted[] };
  deaths: readonly Death[];
  news: readonly News[];
  gains: readonly Gain[];
  promotions: readonly Promotion[];
  talk: readonly Said[];
  centre: Words | null;
  banner: Words | null;
  near: string;
  asked: readonly Asked[];
  answered: Answered | null;
  /** What the player has said to the vote that is on. */
  voted: "yes" | "no" | null;
  scores: { at: number; list: readonly Score[]; axis: number; allies: number } | null;
  statistics: ReadonlyMap<number, Statistics>;
  end: EndNumbers;
  /** Where one starts: the place asked for, and the one that will be. Counted as Start.id. */
  start: { chosen: number; real: number } | null;
  /** Hand grenades left, as far as the game has said it. */
  grenades: number | null;
  voices: VoiceLists | null;
  /** The maps in the player's packs, for a vote. */
  maps: readonly MapName[];
  /** The player's role among the server's admins, and the lists for their bar. */
  admin: AdminSeen;
  /** How many things have happened, for their keys. */
  count: number;
}

const NO_END: EndNumbers = {
  deeds: new Map(),
  minutes: new Map(),
  accuracy: new Map(),
  hits: new Map(),
  asked: [],
};

export const initialMatch = (): Match => ({
  time: BEFORE_TIME,
  numbers: null,
  worked: LONG_AGO,
  marks: NO_MARKS,
  map: null,
  strings: new Map(),
  rules: {},
  players: new Map(),
  starts: [],
  spots: [],
  fireteams: [],
  thresholds: readThresholds(""),
  began: new Map(),
  spotted: { at: BEFORE_TIME, list: [] },
  deaths: [],
  news: [],
  gains: [],
  promotions: [],
  talk: [],
  centre: null,
  banner: null,
  near: "",
  asked: [],
  answered: null,
  voted: null,
  scores: null,
  statistics: new Map(),
  end: NO_END,
  start: null,
  grenades: null,
  voices: null,
  maps: [],
  admin: NO_ADMIN,
  count: 0,
});

/** What a new map, or the same one from its start, wipes away. */
const FRESH = {
  spotted: { at: BEFORE_TIME, list: [] },
  deaths: [],
  news: [],
  gains: [],
  promotions: [],
  centre: null,
  banner: null,
  near: "",
  asked: [],
  answered: null,
  scores: null,
  statistics: new Map(),
  end: NO_END,
  began: new Map(),
} satisfies Partial<Match>;

/** How many of each list are kept: more than any screen shows. */
const KEPT = 40;
type Lists = "deaths" | "news" | "gains" | "promotions" | "talk";
type Item<K extends Lists> = Omit<Match[K][number], keyof Happened>;

/** The state with one more thing that happened now. */
function happened<K extends Lists>(state: Match, list: K, item: Item<K>): Match {
  const made = { ...item, key: state.count + 1, at: state.time } as unknown as Match[K][number];
  return { ...state, count: state.count + 1, [list]: [...state[list].slice(1 - KEPT), made] };
}
const said = (state: Match, text: string): Words => ({ key: state.count + 1, at: state.time, text });

/* ---- Who is who ---- */

export const selfOf = (state: Match): number => state.numbers?.self ?? -1;
export const playerOf = (state: Match, client: number): Player | null => state.players.get(client) ?? null;
/** The player's own side; null while they only watch, and before the engine has said it. */
export const ownSide = (state: Match): Side | null => sideOf(state.numbers?.team ?? 3);
export const sideOfPlayer = (state: Match, client: number): Side | null => sideOf(playerOf(state, client)?.team ?? 3);
export const levelsOf = (state: Match, client: number): Levels => playerOf(state, client)?.skills ?? NO_LEVELS;
/** The fireteam of a player. */
export const fireteamOf = (state: Match, client: number): Fireteam | null =>
  state.fireteams.find((team) => team.clients.includes(client)) ?? null;
/** What happened not longer ago than `stay`. */
export const lately = <T extends Happened>(state: Match, list: readonly T[], stay: number): readonly T[] =>
  list.filter(({ at }) => state.time - at < stay);

/* ---- onHud ---- */

const GRENADES = [WP.grenadeAxis, WP.grenadeAllies] as const;
const isGrenade = (id: number): boolean => id === WP.grenadeAxis || id === WP.grenadeAllies;

/**
 * Hand grenades left. The engine tells the rounds of the weapon in the hand only: so they are known from a start on, by
 * the class and its skills, counted while one holds them, and not known after ammunition came from somewhere.
 */
function grenadesNow(state: Match, now: HudNumbers): number | null {
  const before = state.numbers;
  // A gun has a reserve and grenades have none: right after a change the rounds may still be those of the gun.
  if (isGrenade(now.weapon) && now.clip >= 0 && now.reserve < 0) return now.clip;
  if (!GRENADES.some((id) => inBits(id, now.weaponsLow, now.weaponsHigh))) return 0;
  if (!GRENADES.some((id) => inBits(id, now.usableLow, now.usableHigh))) return 0;
  if (now.client !== now.self || !before) return null;
  // Before a start one may have seen a mate's game.
  const started = isWaiting(before) && !isWaiting(now);
  if (started || (before.client === now.client && before.spawnCount !== now.spawnCount)) {
    const player = playerOf(state, now.self);
    return player?.cls ? startGrenades(player.cls, player.skills ?? NO_LEVELS) : null;
  }
  if (before.client !== now.client) return null;
  const supplied = before.weapon === now.weapon && before.reserve >= 0 && now.reserve > before.reserve;
  return supplied ? null : state.grenades;
}

/** The first numbers of a map: what was told before them happened now. */
function beginning(state: Match, time: number): Match {
  const dated = <T extends { at: number }>(item: T): T => (item.at === BEFORE_TIME ? { ...item, at: time } : item);
  return {
    ...state,
    spotted: dated(state.spotted),
    deaths: state.deaths.map(dated),
    news: state.news.map(dated),
    gains: state.gains.map(dated),
    promotions: state.promotions.map(dated),
    talk: state.talk.map(dated),
    centre: state.centre && dated(state.centre),
    banner: state.banner && dated(state.banner),
    asked: state.asked.map(dated),
    answered: state.answered && dated(state.answered),
  };
}

/** Somebody builds, arms or defuses what the same player still looks at. */
const goesOn = (before: HudNumbers | null, now: HudNumbers): boolean =>
  before !== null && before.client === now.client && before.hint === now.hint && before.hintValue < now.hintValue;

export function withHud(before: Match, numbers: HudNumbers): Match {
  const state = before.numbers ? before : beginning(before, numbers.time);
  return {
    ...state,
    time: numbers.time,
    numbers,
    worked: goesOn(state.numbers, numbers) ? numbers.time : state.worked,
    grenades: grenadesNow(state, numbers),
    // The text comes when the player is there, and nothing when they leave.
    near: numbers.nearObjective ? state.near : "",
  };
}

/** What is told again as it was stays the same object: only the people move all the time. */
export const withMarks = (state: Match, marks: Marks): Match => ({
  ...state,
  marks: {
    ...marks,
    marks: shared(state.marks.marks, marks.marks),
    requests: shared(state.marks.requests, marks.requests),
  },
  time: Math.max(state.time, marks.time),
});

/* ---- onEvent ---- */

/** The same picked up again so soon after is no line of its own: several packs lie together. */
const AGAIN_MS = 5000;

function pickedUp(state: Match, type: number, weapon: number, name: string): Match {
  const { kind, text, supplies } = pickupOf(type, weapon, plain(name));
  // Those one counts while they are in the hand.
  const next = supplies && !isGrenade(state.numbers?.weapon ?? 0) ? { ...state, grenades: null } : state;
  const same = lately(next, next.news, AGAIN_MS).find((one) => one.kind === kind && one.text === text);
  if (!same) return happened(next, "news", { kind, state: 0, text });
  return { ...next, news: [...next.news.filter((one) => one !== same), { ...same, at: next.time }] };
}

export function withEvent(state: Match, kind: string, a: number, b: number, c: number, d: number, text: string): Match {
  switch (kind) {
    case "death":
      return happened(state, "deaths", { means: a, who: b, by: c, head: d === 1 });
    case "popup":
      return happened(state, "news", { kind: a, state: b, text: plain(text) });
    case "near":
      return { ...state, near: plain(text) };
    case "pickup":
      return pickedUp(state, b, c, text);
    default:
      return state;
  }
}

/* ---- onConfig ---- */

/** A higher rank or level in the player's own text. */
function promoted(state: Match, before: Player | null, now: Player | null): Match {
  if (!before || !now || before.team !== now.team) return state;
  let next = state;
  if (now.skills && before.skills)
    for (const [skill, level] of Object.entries(now.skills) as [Skill, number][])
      if (level > before.skills[skill]) next = happened(next, "promotions", { skill, level });
  if ((now.rank ?? 0) > (before.rank ?? 0) && before.rank !== null)
    next = happened(next, "promotions", { skill: null, level: now.rank! });
  return next;
}

function withPlayer(state: Match, client: number, text: string): Match {
  const before = playerOf(state, client);
  const player = readPlayer(client, text);
  const players = new Map(state.players);
  if (player) players.set(client, player);
  else players.delete(client);
  const began =
    player?.skills && !state.began.has(client) ? new Map(state.began).set(client, player.skills) : state.began;
  const next: Match = { ...state, players, began };
  // A fireteam's name depends on its leader's side.
  const named = before?.team === player?.team ? next : { ...next, fireteams: readFireteams(next) };
  return client === selfOf(state) ? promoted(named, before, player) : named;
}
const readFireteams = (state: Match): Fireteam[] =>
  fireteams(state.strings, (client) => sideOf(state.players.get(client)?.team ?? 3));

/** What was said on the maps before stays in the list of all talk only (allTalk in talk.ts). */
const nextMap = ({ voices, maps, admin, count, talk }: Match): Match => ({
  ...initialMatch(),
  voices,
  maps,
  admin,
  count,
  talk: talk.map((one) => ({ ...one, at: LONG_AGO })),
});

/** index -1: a new map begins, `text` is its name, and all its texts follow. */
export function withConfig(state: Match, index: number, text: string): Match {
  if (index < 0) return nextMap(state);
  const strings = new Map(state.strings);
  if (text) strings.set(index, text);
  else strings.delete(index);
  const next: Match = { ...state, strings };
  if (index >= CS.players && index < CS.players + MAX_PLAYERS) return withPlayer(next, index - CS.players, text);
  if (index >= CS.starts && index < CS.placeNames) return { ...next, starts: starts(strings) };
  if (index >= CS.placeNames && index < CS.afterPlaces) return { ...next, spots: spots(strings) };
  if (index >= CS.fireteams && index < CS.afterFireteams) return { ...next, fireteams: readFireteams(next) };
  if (index === CS.voteTime) return { ...next, voted: null };
  if (index === CS.rules) return { ...next, rules: readInfo(text) };
  if (index === CS.levels) return { ...next, thresholds: readThresholds(text) };
  return next;
}

export const withMap = (state: Match, map: GameMap | null): Match => ({ ...state, map });
export const withVoices = (state: Match, voices: VoiceLists): Match => ({ ...state, voices });
export const withMaps = (state: Match, maps: readonly MapName[]): Match => ({ ...state, maps });

/* ---- onServerCommand ---- */

/** PM_ANNOUNCE and the like say it again as the popup does: once is enough. */
const TWICE_MS = 1000;
const placeOf = (at: readonly number[] | null): Place | null =>
  at && at.length === 3 ? { x: at[0]!, y: at[1]!, z: at[2]! } : null;
const byClient = <T>(list: readonly T[], from = 0): ReadonlyMap<number, T> =>
  new Map(list.map((item, i) => [from + i, item]));

export function withLine(state: Match, line: Line): Match {
  switch (line.is) {
    case "chat":
      return happened(state, "talk", {
        from: line.from,
        name: line.name,
        to: line.to,
        text: line.text,
        call: null,
        random: 0,
        recording: -1,
        place: placeOf(line.at),
      });
    case "call":
      return happened(state, "talk", {
        from: line.from,
        name: "",
        to: line.to,
        text: line.own,
        call: line.id,
        random: line.random,
        recording: line.recording,
        place: placeOf(line.at),
      });
    case "centre":
      return line.text ? { ...state, count: state.count + 1, centre: said(state, line.text) } : state;
    case "banner":
      return line.text ? { ...state, count: state.count + 1, banner: said(state, line.text) } : state;
    case "news":
      return !line.text || lately(state, state.news, TWICE_MS).some(({ text }) => text === line.text)
        ? state
        : happened(state, "news", { kind: line.kind, state: 0, text: line.text });
    case "gain":
      return happened(state, "gains", { skill: line.skill, points: line.points, reason: line.reason });
    case "spotted":
      return {
        ...state,
        spotted: { at: state.time, list: readSpotted(line.numbers, (state.map?.layers.length ?? 0) > 0) },
      };
    case "classes":
      return { ...state, spotted: { ...state.spotted, list: withClasses(state.spotted.list, line.numbers) } };
    case "scores":
      return {
        ...state,
        scores: line.first
          ? { at: state.time, list: line.list, axis: line.axis, allies: line.allies }
          : state.scores && { ...state.scores, list: [...state.scores.list, ...line.list] },
      };
    case "statistics":
      return {
        ...state,
        statistics: new Map(state.statistics).set(line.statistics.client, line.statistics),
      };
    case "deeds": {
      const half = Math.floor(whole(state.rules.sv_maxclients, MAX_PLAYERS) / 2);
      const made = byClient(line.list, line.first ? 0 : half);
      return { ...state, end: { ...state.end, deeds: new Map([...state.end.deeds, ...made]) } };
    }
    case "minutes":
      return { ...state, end: { ...state.end, minutes: byClient(line.list) } };
    case "accuracy":
      return { ...state, end: { ...state.end, accuracy: byClient(line.list) } };
    case "hits": {
      const [client = selfOf(state), ...asked] = state.end.asked;
      return { ...state, end: { ...state.end, asked, hits: new Map(state.end.hits).set(client, line.hits) } };
    }
    case "question": {
      const others = state.asked.filter(({ about }) => about !== line.about);
      const { about, client, by } = line;
      const asked: Asked = { key: state.count + 1, at: state.time, about, client, by, said: null };
      return { ...state, count: state.count + 1, asked: [...others, asked] };
    }
    case "answer":
      return {
        ...state,
        count: state.count + 1,
        asked: state.asked.filter(({ about }) => about !== line.about),
        // That the server has the answer is no news to who gave it.
        answered:
          line.answer === "answered"
            ? state.answered
            : { key: state.count + 1, at: state.time, about: line.about, answer: line.answer },
      };
    case "start":
      return { ...state, start: { chosen: line.chosen, real: line.real + 1 } };
    case "restart":
      return { ...state, ...FRESH, began: beganNow(state) };
    case "admin":
      return { ...state, admin: withAdminLine(state.admin, line.text) };
  }
}
const beganNow = (state: Match): ReadonlyMap<number, Levels> =>
  new Map([...state.players].flatMap(([client, { skills }]) => (skills ? [[client, skills] as const] : [])));

/* ---- What the player does in the page ---- */

/** The player answered the question `key`, or the vote (`key` null). */
export const withAnswer = (state: Match, key: number | null, yes: boolean): Match =>
  key === null
    ? { ...state, voted: yes ? "yes" : "no" }
    : { ...state, asked: state.asked.map((one) => (one.key === key ? { ...one, said: yes ? "yes" : "no" } : one)) };
/** The page asked the server where a player hit. */
export const withHitsAsked = (state: Match, client: number): Match => ({
  ...state,
  end: { ...state.end, asked: [...state.end.asked, client] },
});
