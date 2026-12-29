// The match as the HUD shows it, from what the engine tells the page: each snapshot of the game, its deaths, the
// match's settings and the server's lines. Pure, so it is unit tested: every change gives a new state, and a part that
// didn't change stays the same object, so that only what shows it draws again. Times called `at` are the page's clock.
import { type Cause, causeOf, type Holdable, holdableOf, itemOf, plainText, type Powerup, POWERUPS } from "./names";
import { type Item, type Weapon, weaponOf, WEAPONS } from "./names";
import {
  CONFIG,
  MAX_PLAYERS,
  number,
  type Player,
  readChat,
  readPlayer,
  readRules,
  readScores,
  type Row,
  type Rules,
  type Said,
  scoreIn,
  words,
} from "./servertext";
import { EVENT, MOVE, type Snap } from "./snap";

/** How long each thing stays. */
export const FEED_MS = 5000;
export const CARD_MS = 2600;
export const PICKUP_MS = 2200;
export const NOTICE_MS = 3000;
export const CHAT_MS = 8000;
/** The server lets a player back in this long after their death (g_combat.c). */
export const RESPAWN_MS = 1700;
const FEED_LINES = 5;
const CHAT_LINES = 6;

export type Medal = "excellent" | "impressive" | "humiliation";
const MEDALS: readonly Medal[] = ["humiliation", "excellent", "impressive"];

export type Kill = { id: number; at: number; killer: number | null; victim: number; cause: Cause };
export type Carried = { weapon: Weapon; ammo: number };
/** The card under the crosshair: whom the player fragged, a medal, or both. */
export type Card = {
  id: number;
  at: number;
  victim: string | null;
  medal: Medal | null;
  place: number;
  tied: boolean;
  score: number;
};
export type Vote = { text: string; yes: number; no: number };
export type Line = Said & { id: number; at: number };

export type HudState = {
  /** The first snapshot of this map has come. */
  live: boolean;
  rules: Rules | null;
  players: ReadonlyMap<number, Player>;
  phase: "playing" | "dead" | "watching" | "over";
  self: number;
  /** Whom the player follows, or null. */
  follows: number | null;
  health: number;
  armour: number;
  carried: readonly Carried[];
  /** The weapon in hand or on its way there. */
  weapon: Weapon | null;
  holdable: Holdable | null;
  powerups: readonly { kind: Powerup; seconds: number }[];
  score: number;
  place: number;
  tied: boolean;
  /** The two best scores on the server, null where there is no such player. */
  first: number | null;
  second: number | null;
  /** Seconds left, or played on a server without a time limit; null before it is known. */
  clock: number | null;
  /** Seconds until the match starts, -1 while it waits for players, null once it goes. */
  warmup: number | null;
  target: number | null;
  kills: readonly Kill[];
  card: Card | null;
  /** The player's last death, until they are back. */
  death: { at: number; killer: number | null; cause: Cause; own: boolean } | null;
  pickup: { id: number; at: number; item: Item; count: number } | null;
  notice: { id: number; at: number; text: string } | null;
  chat: readonly Line[];
  vote: Vote | null;
  /** The last list of scores, kept up with every kill until the next. */
  rows: readonly Row[];
  /** Kept for the next change. */
  config: ReadonlyMap<number, string>;
  snap: Snap | null;
  frag: { victim: number } | null;
  ids: number;
};

export const initialHud = (): HudState => ({
  live: false,
  rules: null,
  players: new Map(),
  phase: "playing",
  self: -1,
  follows: null,
  health: 0,
  armour: 0,
  carried: [],
  weapon: null,
  holdable: null,
  powerups: [],
  score: 0,
  place: 1,
  tied: false,
  first: null,
  second: null,
  clock: null,
  warmup: null,
  target: null,
  kills: [],
  card: null,
  death: null,
  pickup: null,
  notice: null,
  chat: [],
  vote: null,
  rows: [],
  config: new Map(),
  snap: null,
  frag: null,
  ids: 0,
});

/** The one before when nothing in it changed. */
const keep = <T>(before: T, now: T): T => (JSON.stringify(before) === JSON.stringify(now) ? before : now);

export function withConfig(state: HudState, index: number, text: string): HudState {
  // The chat goes on over a change of map.
  if (index === CONFIG.reset) return { ...initialHud(), chat: state.chat, ids: state.ids };
  const config = new Map(state.config).set(index, text);
  const next = { ...state, config };
  if (index >= CONFIG.players && index < CONFIG.players + MAX_PLAYERS) {
    const players = new Map(state.players);
    const player = readPlayer(text);
    if (player) players.set(index - CONFIG.players, player);
    else players.delete(index - CONFIG.players);
    return { ...next, players };
  }
  switch (index) {
    case CONFIG.rules:
      return { ...next, rules: readRules(text) };
    case CONFIG.first:
      return { ...next, first: scoreIn(text) };
    case CONFIG.second:
      return { ...next, second: scoreIn(text) };
    case CONFIG.voteEnds:
    case CONFIG.vote:
    case CONFIG.voteYes:
    case CONFIG.voteNo:
      return { ...next, vote: voteIn(config) };
    default:
      return next;
  }
}

function voteIn(config: ReadonlyMap<number, string>): Vote | null {
  if (number(config.get(CONFIG.voteEnds)) === 0) return null;
  const count = (index: number) => number(config.get(index));
  return {
    text: plainText(config.get(CONFIG.vote) ?? "").replaceAll('"', ""),
    yes: count(CONFIG.voteYes),
    no: count(CONFIG.voteNo),
  };
}

/** A death anywhere on the map. The engine gives a snapshot's deaths just before the snapshot. */
export function withDeath(state: HudState, means: number, victim: number, by: number, now: number): HudState {
  // The world, or the player themselves, is nobody's frag.
  const killer = by >= 0 && by < MAX_PLAYERS && by !== victim ? by : null;
  const cause = causeOf(means);
  const kill: Kill = { id: state.ids + 1, at: now, killer, victim, cause };
  const scorer = killer ?? victim;
  const change = killer === null ? -1 : 1;
  const next: HudState = {
    ...state,
    ids: kill.id,
    kills: [...state.kills.filter(({ at }) => now - at < FEED_MS), kill].slice(-FEED_LINES),
    rows: state.rows.map((row) => (row.client === scorer ? { ...row, score: row.score + change } : row)),
  };
  if (victim === state.self) next.death = { at: now, killer, cause, own: by === victim };
  else if (killer === state.self) next.frag = { victim };
  return next;
}

export function withSnap(state: HudState, snap: Snap, now: number): HudState {
  const { config, snap: before } = state;
  const follows = snap.following && snap.client !== snap.self ? snap.client : null;
  const over = snap.move === MOVE.intermission;
  const watching = follows !== null || snap.spectating;
  const dead = !watching && (snap.move === MOVE.dead || snap.health <= 0);
  const starts = number(config.get(CONFIG.warmup));
  const next: HudState = {
    ...state,
    snap,
    live: true,
    self: snap.self,
    follows,
    phase: over ? "over" : watching ? "watching" : dead ? "dead" : "playing",
    health: Math.max(0, snap.health),
    armour: Math.max(0, snap.armour),
    carried: keep(state.carried, carriedIn(snap)),
    weapon: weaponOf(snap.picked) ?? weaponOf(snap.weapon),
    holdable: holdableOf(snap.holdable),
    powerups: keep(state.powerups, powerupsIn(snap)),
    score: snap.score,
    place: snap.place,
    tied: snap.tied,
    clock: clockAt(state, snap.time),
    warmup: starts === 0 ? null : starts < 0 ? -1 : Math.max(0, Math.ceil((starts - snap.time) / 1000)),
    target: snap.target === snap.self ? null : snap.target,
    death: dead ? state.death : null,
    frag: null,
  };
  // The first snapshot, or another player's eyes: its counts say nothing about what just happened.
  const same = before !== null && before.client === snap.client && before.time <= snap.time;
  const medal = same ? (MEDALS.find((kind) => snap.medals[kind] > before.medals[kind]) ?? null) : null;
  if (!watching && !over && (state.frag || medal)) {
    next.ids++;
    next.card = {
      id: next.ids,
      at: now,
      victim: state.frag ? (state.players.get(state.frag.victim)?.name ?? "A player") : null,
      medal,
      place: snap.place,
      tied: snap.tied,
      score: snap.score,
    };
  }
  const fresh = same ? snap.events.count - before.events.count : 0;
  for (const { event, parm } of fresh > 0 ? snap.events.last.slice(-fresh) : []) {
    const item = event === EVENT.pickup ? itemOf(parm) : null;
    if (!item) continue;
    next.ids++;
    const again = next.pickup && next.pickup.item === item && now - next.pickup.at < PICKUP_MS;
    next.pickup = { id: next.ids, at: now, item, count: again ? next.pickup!.count + 1 : 1 };
  }
  return next;
}

function carriedIn({ weapons, ammo }: Snap): Carried[] {
  return WEAPONS.flatMap((weapon, i) => (weapons & (1 << (i + 1)) ? [{ weapon, ammo: ammo[i + 1] ?? 0 }] : []));
}

/** One that never runs out, as a map may give, isn't counted down: those end long after any match. */
const ENDLESS_S = 999;
function powerupsIn({ powerups, time }: Snap): { kind: Powerup; seconds: number }[] {
  return POWERUPS.flatMap((kind, i) => {
    const seconds = Math.ceil(((powerups[i + 1] ?? 0) - time) / 1000);
    return seconds > 0 && seconds <= ENDLESS_S ? [{ kind, seconds }] : [];
  });
}

function clockAt({ rules, config }: HudState, time: number): number | null {
  const started = config.get(CONFIG.started);
  if (!rules || started === undefined) return null;
  const played = Math.max(0, time - number(started)) / 1000;
  return rules.minutes ? Math.max(0, Math.ceil(rules.minutes * 60 - played)) : Math.floor(played);
}

export function withCommand(state: HudState, line: string, now: number): HudState {
  const [command, ...args] = words(line);
  const text = args[0] ?? "";
  switch (command) {
    case "chat":
    case "tchat":
      return withLine(state, readChat(text), now);
    case "print": {
      // The game has said the rest its own way: deaths, and who joined, in the middle of the screen.
      const said = plainText(text);
      return / (disconnected|timed out|was kicked)$/i.test(said)
        ? withLine(state, { name: null, text: said }, now)
        : state;
    }
    case "cp": {
      const said = plainText(text.replaceAll("\n", " "));
      const id = state.ids + 1;
      return { ...state, ids: id, notice: said ? { id, at: now, text: said } : null };
    }
    case "scores":
      return { ...state, rows: readScores(args) };
    case "map_restart":
      // The same map from the start: the settings stay, and what happened goes.
      return { ...state, kills: [], card: null, death: null, pickup: null, frag: null, rows: [], snap: null };
    default:
      return state;
  }
}

function withLine(state: HudState, said: Said, now: number): HudState {
  if (!said.text) return state;
  const id = state.ids + 1;
  return { ...state, ids: id, chat: [...state.chat, { ...said, id, at: now }].slice(-CHAT_LINES) };
}

/** The best player who isn't this one: who leads, or who comes next when the player does. */
export type Rival = { client: number | null; score: number };
export function rivalOf({ first, second, place, tied, self, phase, rows, players }: HudState): Rival | null {
  const leading = phase !== "watching" && place === 1;
  const score = leading && !tied ? second : first;
  if (score === null) return null;
  const known = rows.find((row) => row.client !== self && row.score === score && players.has(row.client));
  return { client: known?.client ?? null, score };
}

/** The server only says the best scores, not whose they are: true when the list of players has to be asked for. */
export const wantsScores = (state: HudState): boolean => state.live && rivalOf(state)?.client === null;

/** Our HUD is for Free for All: the other modes keep the game's own. */
export const ownHud = ({ live, rules }: HudState): boolean => live && rules?.type === 0;
