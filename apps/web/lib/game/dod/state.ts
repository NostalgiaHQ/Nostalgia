// A Day of Defeat match as its screens show it: what the shared match state (lib/game/match/state) has no place for,
// built from the server's messages and the client's own numbers by pure functions.
import { type BarGame, COUNTER_STRIKE_BAR } from "../../shared/adminBar";
import type { TeamName } from "../match/messages";
import { KILLS_KEPT, type MatchState, type Player } from "../match/state";
import { classPicker, type ClassPicker, isSide, type Side, SOLDIERS, TEAM, TEAM_MENU } from "./classes";
import { carries, type FrontNumbers, NO_NUMBERS } from "./client";
import { type Point, pointsFrom, withCrew, withOwner, withoutTaking, withPace, withStart } from "./flags";
import type { FrontMessage } from "./messages";
import { deathBy, isThrown } from "./weapons";

/** RoundState's numbers. */
const ROUND = { ready: 0, running: 1, allies: 3, axis: 4, draw: 5 } as const;
/** A player's status: dead, or carrying something the map wants moved. */
const STATUS = { dead: 1, carrying: 5 } as const;
/** GameRules' bits. */
const RULE = { waves: 2, british: 4 } as const;

export type Arm = { ammo: number; clip: number; slot: number; position: number };
export type Standing = { team: number; playerClass: number; flags: number; status: number };
export type RoundWon = {
  /** Null for a draw. */
  side: Side | null;
  at: number;
  /** How long the round took, in milliseconds; null when we joined in the middle. */
  took: number | null;
  best: Best;
};
/** Who did most in a round: their number and how many. */
export type Best = { flags: Top | null; kills: Top | null };
export type Top = { player: number; count: number };

export type Front = {
  numbers: FrontNumbers;
  /** Each weapon's kind of ammunition, the most its clip holds (-1 without one), and its place in the weapon list. */
  arms: Readonly<Record<number, Arm>>;
  /** What is carried of each kind of ammunition. */
  ammo: Readonly<Record<number, number>>;
  points: readonly Point[];
  /** By player index. */
  standings: Readonly<Record<number, Standing>>;
  /** The round's own clock, where a map has one: what it showed `at`, and whether it runs. */
  clock: { seconds: number; at: number; runs: boolean } | null;
  /** When the men of our side who wait come back (ms); null when nobody waits. */
  waveAt: number | null;
  /** Whether each side's dead come back in waves, or wait for the next round. */
  waves: Readonly<Record<Side, boolean>>;
  british: boolean;
  /** When the running round began (ms), if we saw it. */
  roundSince: number | null;
  /** The scores as it began, to tell who did most in it. */
  before: Readonly<Record<number, { flags: number; frags: number }>>;
  won: RoundWon | null;
  /** The menu the server opened for us: the side, or the class. */
  asks: { kind: "team" } | { kind: "class"; picker: ClassPicker } | null;
  /** The picture of what we carry; "" for nothing. */
  carrying: string;
  /** The pictures of the areas we stand in, by the area's number, and whether each shows. */
  areas: Readonly<Record<number, { sprite: string; on: boolean }>>;
  /** The health of the player we aim at. */
  aimedHealth: number;
  /** Who killed us last and with what, and what our server adds: how far off they were and how much health they had. */
  killer: Killer | null;
  /** Team Deathmatch: the kills that win a map for a side, 0 without a limit. Null in the other modes. */
  killLimit: number | null;
  /** Realism: no crosshair and no small map, and the fallen see nothing. */
  realism: boolean;
};
export type Killer = { player: number; weapon: number; metres: number | null; health: number | null };

export const initialFront = (): Front => ({
  numbers: NO_NUMBERS,
  arms: {},
  ammo: {},
  points: [],
  standings: {},
  clock: null,
  waveAt: null,
  waves: { 1: true, 2: true },
  british: false,
  roundSince: null,
  before: {},
  won: null,
  asks: null,
  carrying: "",
  areas: {},
  aimedHealth: 0,
  killer: null,
  killLimit: null,
  realism: false,
});

/** What Ultimate Sounds tells the one who died (ultimate_sounds.sma), by its slots. */
export const KILLER_SLOTS = { metres: 160, health: 161 } as const;
/** What a mode's own plugin tells the HUD (nostalgia_dodtdm.sma, nostalgia_realism.sma), by its slots. */
export const MODE_SLOTS = { killLimit: 162, realism: 163 } as const;

const NOBODY: Standing = { team: 0, playerClass: 0, flags: 0, status: 0 };

const withStanding = (front: Front, player: number, change: Partial<Standing>): Front =>
  player < 1 || player > 32
    ? front
    : {
        ...front,
        standings: { ...front.standings, [player]: { ...(front.standings[player] ?? NOBODY), ...change } },
      };

const withPoints = (front: Front, points: readonly Point[]): Front =>
  points === front.points ? front : { ...front, points };

/** What the message means for our screens; `state` has the kills, which count towards a round's best. */
export function applyFront(front: Front, message: FrontMessage, state: MatchState, now: number): Front {
  const { name, data } = message;
  switch (name) {
    case "WeaponList":
      return {
        ...front,
        arms: {
          ...front.arms,
          [data.id]: { ammo: data.ammo, clip: data.clip, slot: data.slot, position: data.position },
        },
      };
    case "AmmoX":
    case "AmmoShort":
      return { ...front, ammo: { ...front.ammo, [data.type]: data.count } };
    case "Object":
      return { ...front, carrying: data.sprite };
    case "ClientAreas": {
      if (data.status === 2) return { ...front, areas: {} };
      const known = front.areas[data.index] ?? { sprite: "", on: false };
      const area = data.status === 255 ? { sprite: data.sprite, on: true } : { ...known, on: data.status === 1 };
      return { ...front, areas: { ...front.areas, [data.index]: area } };
    }
    case "StatusValue":
      return { ...front, aimedHealth: data.health };
    case "InitObj":
      return { ...front, points: pointsFrom(data, front.points) };
    case "SetObj":
      return withPoints(front, withOwner(front.points, data));
    case "StartProg":
    case "StartProgF":
      return withPoints(front, withStart(front.points, data, now));
    case "ProgUpdate":
      return withPoints(front, withPace(front.points, data, now));
    case "CancelProg":
      return withPoints(front, withoutTaking(front.points, data));
    case "PlayersIn":
      return withPoints(front, withCrew(front.points, data));
    case "TimerStatus":
      return { ...front, clock: { seconds: data.seconds, at: now, runs: data.on } };
    case "WaveTime":
      return { ...front, waveAt: data.seconds > 0 ? now + data.seconds * 1000 : null };
    case "RoundState":
      return withRound(front, data.state, state, now);
    case "GameRules":
      return {
        ...front,
        waves: { 1: (data.allies & RULE.waves) !== 0, 2: (data.axis & RULE.waves) !== 0 },
        british: (data.allies & RULE.british) !== 0,
      };
    case "ScoreInfo":
    case "ScoreInfoLong":
      return withStanding(front, data.player, {
        team: data.team,
        playerClass: data.playerClass,
        flags: data.flags,
        status: data.status,
      });
    case "ScoreShort":
      return withStanding(front, data.player, { flags: data.flags, status: data.status });
    case "ObjScore":
      return withStanding(front, data.player, { flags: data.flags });
    case "PStatus":
      return withStanding(front, data.player, { status: data.status });
    case "PClass":
      return withStanding(front, data.player, { playerClass: data.playerClass });
    case "PTeam":
      return withStanding(front, data.player, { team: data.team });
    case "VGUIMenu": {
      if (data.menu === TEAM_MENU) return { ...front, asks: { kind: "team" } };
      const picker = classPicker(data.menu, data.param);
      return picker ? { ...front, asks: { kind: "class", picker } } : front;
    }
    case "NosStatus": {
      if (data.index === MODE_SLOTS.killLimit) return { ...front, killLimit: data.value };
      if (data.index === MODE_SLOTS.realism) return { ...front, realism: data.value !== 0 };
      if (!front.killer) return front;
      if (data.index === KILLER_SLOTS.metres) return { ...front, killer: { ...front.killer, metres: data.value } };
      if (data.index === KILLER_SLOTS.health) return { ...front, killer: { ...front.killer, health: data.value } };
      return front;
    }
    default:
      return front;
  }
}

const tally = (front: Front, state: MatchState) =>
  Object.fromEntries(
    Object.keys(front.standings).map((index) => [
      index,
      { flags: front.standings[Number(index)]!.flags, frags: state.players[Number(index)]?.frags ?? 0 },
    ]),
  );

function bestOf(front: Front, state: MatchState): Best {
  const now = tally(front, state);
  const most = (of: "flags" | "frags"): Top | null => {
    let top: Top | null = null;
    for (const [index, score] of Object.entries(now)) {
      const count = score[of] - (front.before[Number(index)]?.[of] ?? 0);
      if (count > (top?.count ?? 0)) top = { player: Number(index), count };
    }
    return top;
  };
  return { flags: most("flags"), kills: most("frags") };
}

function withRound(front: Front, round: number, state: MatchState, now: number): Front {
  switch (round) {
    case ROUND.ready:
      return { ...front, won: null, roundSince: null, before: tally(front, state) };
    case ROUND.running:
      return {
        ...front,
        won: null,
        roundSince: front.roundSince ?? now,
        before: front.roundSince === null ? tally(front, state) : front.before,
      };
    case ROUND.allies:
    case ROUND.axis:
    case ROUND.draw:
      return {
        ...front,
        won: {
          side: round === ROUND.draw ? null : round === ROUND.allies ? TEAM.allies : TEAM.axis,
          at: now,
          took: front.roundSince === null ? null : now - front.roundSince,
          best: bestOf(front, state),
        },
        roundSince: null,
      };
    default:
      return front;
  }
}

/** The client's numbers, read a few times a second; the same object when none of them changed. */
export function withNumbers(front: Front, numbers: FrontNumbers): Front {
  const keys = Object.keys(numbers) as (keyof FrontNumbers)[];
  return keys.every((key) => front.numbers[key] === numbers[key]) ? front : { ...front, numbers };
}

/** A side in the terms the shared screens colour by: the allies are T's, the axis CT's (their colours are the styles'). */
export const sideName = (team: number | undefined): TeamName =>
  team === TEAM.allies ? "T" : team === TEAM.axis ? "CT" : team === TEAM.spectators ? "SPECTATOR" : "UNASSIGNED";

/** Puts the players' sides and scores in the state the shared screens read. */
export function withPlayer(
  state: MatchState,
  front: Front,
  index: number,
  score: Partial<Pick<Player, "frags" | "deaths">> = {},
): MatchState {
  const standing = front.standings[index];
  if (!standing) return state;
  const before = state.players[index];
  const player: Player = {
    frags: 0,
    deaths: 0,
    bomb: false,
    vip: false,
    ...before,
    ...score,
    team: sideName(standing.team),
    dead: standing.status === STATUS.dead,
  };
  return { ...state, players: { ...state.players, [index]: player } };
}

/** A death for the kill feed; the world's killer is 0. */
export function withDeath(
  state: MatchState,
  { killer, victim, weapon }: { killer: number; victim: number; weapon: number },
  now: number,
): MatchState {
  if (victim < 1 || victim > 32) return state;
  const kill = { killer, victim, weapon: deathBy(weapon).picture, headshot: false, at: now };
  return { ...state, kills: [...state.kills.slice(1 - KILLS_KEPT), kill] };
}

/** Whether we're in the fight with a body. */
export const alive = (state: MatchState, { numbers }: Pick<Front, "numbers">): boolean =>
  state.hud.health > 0 && isSide(numbers.team) && numbers.observing === 0 && numbers.deadFlag === 0;

export const isCarrying = ({ status }: Standing): boolean => status === STATUS.carrying;

/** The men of a side who wait to come back. */
export const waiting = ({ standings }: Pick<Front, "standings">, side: number): number =>
  Object.values(standings).filter((it) => it.team === side && it.status === STATUS.dead && it.playerClass > 0).length;

/** How many of a side play a class. */
export const playing = ({ standings }: Pick<Front, "standings">, side: number, soldier: number): number =>
  Object.values(standings).filter((it) => it.team === side && it.playerClass === soldier).length;

export const headcount = ({ standings }: Pick<Front, "standings">, team: number): number =>
  Object.values(standings).filter((it) => it.team === team).length;

export const className = (playerClass: number): string => SOLDIERS.get(playerClass)?.name ?? "";

/** What is left in the clip and beside it, for the weapon in hand; null for one that takes neither. */
export function rounds({ numbers, arms, ammo }: Front): { clip: number | null; reserve: number } | null {
  const arm = arms[numbers.weapon];
  if (!arm || arm.ammo < 0) return null;
  return { clip: arm.clip < 0 || numbers.clip < 0 ? null : numbers.clip, reserve: ammo[arm.ammo] ?? 0 };
}

/** The grenades carried, of every kind together. */
export function grenades({ numbers, arms, ammo }: Front): number {
  const kinds = new Set<number>();
  for (const [id, arm] of Object.entries(arms))
    if (isThrown(Number(id)) && arm.ammo >= 0 && carries(numbers, Number(id))) kinds.add(arm.ammo);
  return [...kinds].reduce((sum, kind) => sum + (ammo[kind] ?? 0), 0);
}

/** The weapons carried, in the order the game lists them. */
export const carried = ({ numbers, arms }: Pick<Front, "numbers" | "arms">): number[] =>
  Object.keys(arms)
    .map(Number)
    .filter((id) => carries(numbers, id))
    .sort((a, b) => arms[a]!.slot - arms[b]!.slot || arms[a]!.position - arms[b]!.position);

/** The seconds on the clock at the top: the round's own where the map has one, else the map's. */
export function clockSeconds({ clock, numbers }: Front, now: number): number | null {
  if (!clock) return numbers.secondsLeft;
  return Math.max(0, clock.seconds - (clock.runs ? (now - clock.at) / 1000 : 0));
}

export const clockText = (seconds: number): string => {
  const whole = Math.ceil(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

/** What the admin bar offers here: the game has rounds, and two sides of its own. */
export const FRONT_BAR: BarGame = {
  ...COUNTER_STRIKE_BAR,
  rounds: false,
  restart: { ...COUNTER_STRIKE_BAR.restart, detail: "Scores and the map timer start over" },
  teams: [
    { id: "Allies", side: "T", name: "the Allies" },
    { id: "Axis", side: "CT", name: "the Axis" },
  ],
};
