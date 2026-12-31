// The match as the HUD shows it, from what the engine tells the page: each snapshot of the game, its deaths, the
// match's settings and the server's lines. Pure, so it is unit tested: every change gives a new state, and a part that
// didn't change stays the same object, so that only what shows it draws again. Times called `at` are the page's clock.
import { type AdminSeen, NO_ADMIN, withAdminLine } from "../../shared/adminSeen";
import { bothHome, type FlagNews, flagNews, type Flags, flagsIn, isFlagGame, wantsTaker, withTaker } from "./flags";
import {
  type Cause,
  causeOf,
  type Holdable,
  holdableOf,
  type Item,
  itemOf,
  type Medal,
  plainText,
  type Powerup,
  POWERUPS,
  type Weapon,
  weaponOf,
  WEAPONS,
} from "./names";
import {
  CONFIG,
  GAME,
  isTeamGame,
  type Mate,
  MAX_PLAYERS,
  number,
  type Player,
  readChat,
  readMates,
  readPlayer,
  readRules,
  readScores,
  type Row,
  type Rules,
  type Said,
  scoreIn,
  type Side,
  SIDE_NAMES,
  SIDES,
  otherSide,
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

/** The rarest first: a card has room for one. */
const MEDALS: readonly Medal[] = ["capture", "humiliation", "excellent", "impressive", "assist", "defence"];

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
/** A death in a duel, for its story. `killer` is null when nobody gets the frag, and the victim loses one. */
export type Frag = { id: number; at: number; seconds: number; killer: number | null; victim: number; cause: Cause };
/** An item the player took, until it is back on the server's clock at `until`. */
export type Return = { id: number; item: Item; until: number; seconds: number };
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
  /** The two best scores on the server, null where there is no such player. With teams, red's and blue's. */
  first: number | null;
  second: number | null;
  /** Seconds left, or played on a server without a time limit; null before it is known. */
  clock: number | null;
  /** Seconds since the match started. */
  played: number | null;
  /** Seconds until the match starts, -1 while it waits for players, null once it goes. */
  warmup: number | null;
  target: number | null;
  kills: readonly Kill[];
  card: Card | null;
  /** The player's last death, until they are back. */
  death: { at: number; killer: number | null; cause: Cause; own: boolean; lost: Side | null } | null;
  pickup: { id: number; at: number; item: Item; count: number } | null;
  notice: { id: number; at: number; text: string } | null;
  chat: readonly Line[];
  vote: Vote | null;
  /** The last list of scores, kept up with every kill until the next. */
  rows: readonly Row[];
  /** Someone joined, left, or went in or out of the match since the last list of scores. */
  stale: boolean;
  /** Every death of a duel, from when the player joined. */
  story: readonly Frag[];
  returning: readonly Return[];
  /** The player's team, or that of the one they follow, as the server last told it. */
  mates: ReadonlyMap<number, Mate>;
  flags: Flags;
  /** The player's role among the server's admins, and what their command bar lists. */
  admin: AdminSeen;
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
  played: null,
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
  stale: true,
  story: [],
  returning: [],
  mates: new Map(),
  flags: bothHome,
  admin: NO_ADMIN,
  config: new Map(),
  snap: null,
  frag: null,
  ids: 0,
});

/** The one before when nothing in it changed. */
const keep = <T>(before: T, now: T): T => (JSON.stringify(before) === JSON.stringify(now) ? before : now);

export function withConfig(state: HudState, index: number, text: string): HudState {
  // The chat goes on over a change of map, and so does a role.
  if (index === CONFIG.reset) return { ...initialHud(), chat: state.chat, admin: state.admin, ids: state.ids };
  const config = new Map(state.config).set(index, text);
  const next = { ...state, config };
  if (index >= CONFIG.players && index < CONFIG.players + MAX_PLAYERS) {
    const players = new Map(state.players);
    const client = index - CONFIG.players;
    const player = readPlayer(text);
    if (player) players.set(client, player);
    else players.delete(client);
    const stale = state.stale || state.players.get(client)?.spectator !== player?.spectator;
    return { ...next, players, stale };
  }
  switch (index) {
    case CONFIG.rules:
      return { ...next, rules: readRules(text) };
    case CONFIG.first:
      return { ...next, first: scoreIn(text) };
    case CONFIG.second:
      return { ...next, second: scoreIn(text) };
    case CONFIG.flags:
      return { ...next, flags: keep(state.flags, flagsIn(text, state.flags, state.snap?.time ?? null)) };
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
  const side = killer === null ? null : (state.players.get(killer)?.side ?? null);
  const own = side !== null && side === state.players.get(victim)?.side;
  // A teammate's death costs a frag, like one's own.
  const change = killer === null || own ? -1 : 1;
  const next: HudState = {
    ...state,
    ids: kill.id,
    kills: [...state.kills.filter(({ at }) => now - at < FEED_MS), kill].slice(-FEED_LINES),
    rows: state.rows.map((row) => (row.client === scorer ? { ...row, score: row.score + change } : row)),
  };
  // The warm-up's don't count, and only a duel's few are kept.
  if (state.rules?.type === GAME.duel && state.warmup === null && state.played !== null) {
    next.story = [...state.story, { id: kill.id, at: now, seconds: state.played, killer, victim, cause }];
  }
  if (victim === state.self) {
    // The last snapshot is from before the death, when they still had it.
    next.death = { at: now, killer, cause, own: by === victim, lost: state.snap?.flag ?? null };
  } else if (killer === state.self) next.frag = { victim };
  return next;
}

export function withSnap(state: HudState, snap: Snap, now: number): HudState {
  const { config, snap: before } = state;
  const follows = snap.following && snap.client !== snap.self ? snap.client : null;
  const over = snap.move === MOVE.intermission;
  const watching = follows !== null || snap.spectating;
  const dead = !watching && (snap.move === MOVE.dead || snap.health <= 0);
  const starts = number(config.get(CONFIG.warmup));
  // The server's clock goes on after a match, whose end is what counts.
  const ended = over && state.phase === "over" && state.played !== null;
  const played = ended ? state.played : playedAt(config, snap.time);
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
    clock: clockOf(state.rules, played),
    played,
    warmup: starts === 0 ? null : starts < 0 ? -1 : Math.max(0, Math.ceil((starts - snap.time) / 1000)),
    target: snap.target === snap.self ? null : snap.target,
    death: dead ? state.death : null,
    frag: null,
    returning: keep(state.returning, returningAt(state.returning, snap.time)),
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
    if (item.back && !watching && state.rules?.type === GAME.duel) {
      const until = snap.time + item.back * 1000;
      next.returning = [...next.returning, { id: next.ids, item, until, seconds: item.back }];
    }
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

const returningAt = (returning: readonly Return[], time: number): Return[] =>
  returning
    .map((one) => ({ ...one, seconds: Math.ceil((one.until - time) / 1000) }))
    .filter(({ seconds }) => seconds > 0);

function playedAt(config: ReadonlyMap<number, string>, time: number): number | null {
  const started = config.get(CONFIG.started);
  return started === undefined ? null : Math.floor(Math.max(0, time - number(started)) / 1000);
}

const clockOf = (rules: Rules | null, played: number | null): number | null =>
  rules && played !== null ? (rules.minutes ? Math.max(0, rules.minutes * 60 - played) : played) : null;

const SERVER_SAYS = "server: ";

export function withCommand(state: HudState, line: string, now: number): HudState {
  const [command, ...args] = words(line);
  const text = args[0] ?? "";
  switch (command) {
    case "chat":
    case "tchat":
      return withLine(state, readChat(text), now);
    case "tinfo": {
      const mates = readMates(args);
      const same = JSON.stringify([...mates]) === JSON.stringify([...state.mates]);
      return same ? state : { ...state, mates };
    }
    case "print": {
      // The game has said the rest its own way: deaths, and who joined, in the middle of the screen.
      const said = plainText(text);
      if (said.startsWith("May not switch teams"))
        return withNotice(state, "You can change sides every 5 seconds", now);
      if (isFlagGame(state.rules)) {
        const news = flagNews(said, state.players);
        if (news) return withFlagNews(state, news, now);
      }
      // What the server itself says: the next map, or what an admin did.
      if (said.startsWith(SERVER_SAYS)) {
        return withLine(state, { name: null, text: said.slice(SERVER_SAYS.length) }, now);
      }
      return / (disconnected|timed out|was (kicked|banned).*)$/i.test(said)
        ? withLine(state, { name: null, text: said }, now)
        : state;
    }
    case "oa":
      return { ...state, admin: withAdminLine(state.admin, text) };
    case "cp":
      return withNotice(state, plainText(text.replaceAll("\n", " ")), now);
    case "scores":
      return withScores(state, readScores(args));
    case "map_restart":
      // The same map from the start: the settings stay, and what happened goes.
      return {
        ...state,
        kills: [],
        card: null,
        death: null,
        pickup: null,
        frag: null,
        rows: [],
        stale: true,
        story: [],
        returning: [],
        mates: new Map(),
        played: null,
        snap: null,
      };
    default:
      return state;
  }
}

function withFlagNews(state: HudState, { what, flag, by, name }: FlagNews, now: number): HudState {
  if (what === "got") return { ...state, flags: withTaker(state.flags, flag, by) };
  // The player's own has the medal's card.
  return by === state.self ? state : withNotice(state, `${name} scored for ${SIDE_NAMES[otherSide(flag)]}`, now);
}

export function withScores(state: HudState, rows: readonly Row[]): HudState {
  const flags = SIDES.reduce((known, side) => {
    const row = rows.find((one) => one.flag === side);
    return row && known[side].at === "taken" ? withTaker(known, side, row.client) : known;
  }, state.flags);
  return { ...state, rows, stale: false, flags: keep(state.flags, flags) };
}

function withNotice(state: HudState, text: string, now: number): HudState {
  const id = state.ids + 1;
  return { ...state, ids: id, notice: text ? { id, at: now, text } : null };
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

/**
 * True when the list of players has to be asked for: the server only says the best scores, not whose they are, and in a
 * duel only the list has the order of those who wait. With flags it says who took one before the player came.
 */
export function wantsScores(state: HudState): boolean {
  if (!state.live) return false;
  if (isTeamGame(state.rules)) return wantsTaker(state);
  return state.rules?.type === GAME.duel ? state.stale : rivalOf(state)?.client === null;
}

const OURS: readonly number[] = Object.values(GAME);
/** Whether the mode has a HUD of ours: every mode a server of ours can run. */
export const ownHud = ({ live, rules }: HudState): boolean => live && rules !== null && OURS.includes(rules.type);
