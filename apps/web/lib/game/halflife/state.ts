// What the suit's HUD shows beyond the match state both GoldSrc games share (lib/game/match/state): the weapons carried
// and their ammunition, the flashlight, pickups and the teams, from the server's messages and the client's own numbers.
// Pure, and each part is replaced only when it changes.
import { type BarGame, COUNTER_STRIKE_BAR } from "../../shared/adminBar";
import type { ChatDraft } from "../match/chat";
import { chatSpans } from "../match/chat";
import type { TeamName } from "../match/messages";
import { KILLS_KEPT, type MatchState, type Player } from "../match/state";
import { ammoWords, itemWords, weaponWords } from "./arsenal";
import { type Cooldown, RELOAD_SLOT } from "./cannon";
import { type HudNumbers, NO_NUMBERS } from "./client";
import { type Flags, type FlagTeam, withFlags } from "./flags";
import type { AmmoKind, SuitMessage } from "./messages";
import { type Round, withRound } from "./round";

export type Weapon = {
  id: number;
  name: string;
  /** Counted from 0, as the server does. */
  slot: number;
  position: number;
  ammo: AmmoKind | null;
  second: AmmoKind | null;
};

export type Pickup = { id: number; at: number; text: string; type?: number; count?: number };

export type Suit = {
  numbers: HudNumbers;
  weapons: Readonly<Record<number, Weapon>>;
  /** Rounds in each weapon's clip, by weapon id. */
  clips: Readonly<Record<number, number>>;
  /** Rounds carried, by ammunition type. */
  ammo: Readonly<Record<number, number>>;
  /** The weapon in hand, 0 for none. */
  active: number;
  /** The view's width in degrees, as a zoomed weapon narrows it; 0 is the usual. */
  fov: number;
  light: { on: boolean; battery: number };
  /** How long the tau cannon takes after a shot, in milliseconds, in a mode of ours that sets it; 0 in the others. */
  reload: number;
  /** Its last wait, where a mode sets one. */
  cannon: Cooldown | null;
  /** The round, in a mode of ours that has them. */
  round: Round | null;
  /** Both flags, in Capture the Flag. */
  flags: Flags | null;
  pickups: readonly Pickup[];
  /** A team match's teams, by the names the server gives them, in its order. */
  teams: readonly string[];
  /** Each player's team as the server names it; "" for a spectator, and absent where everyone plays alone. */
  teamOf: Readonly<Record<number, string>>;
};

export const initialSuit = (): Suit => ({
  numbers: NO_NUMBERS,
  weapons: {},
  clips: {},
  ammo: {},
  active: 0,
  fov: 0,
  light: { on: false, battery: 100 },
  reload: 0,
  cannon: null,
  round: null,
  flags: null,
  pickups: [],
  teams: [],
  teamOf: {},
});

/** How long a pickup shows, and how many at once. */
export const PICKUP_MS = 5000;
export const PICKUPS_SHOWN = 5;

export const freshPickups = (pickups: readonly Pickup[], now: number): Pickup[] =>
  pickups.filter((p) => now - p.at < PICKUP_MS).slice(-PICKUPS_SHOWN);

function withPickup(suit: Suit, part: Omit<Pickup, "id" | "at">, now: number): Suit {
  const id = (suit.pickups.at(-1)?.id ?? 0) + 1;
  const kept = freshPickups(suit.pickups, now);
  // The same ammunition again, as from a box and then its gun, adds up in one line.
  const same = part.type === undefined ? undefined : kept.find((p) => p.type === part.type);
  if (!same) return { ...suit, pickups: [...kept, { ...part, id, at: now }] };
  const count = (same.count ?? 0) + (part.count ?? 0);
  return { ...suit, pickups: [...kept.filter((p) => p !== same), { ...part, count, id, at: now }] };
}

export const pickupText = ({ text, count }: Pickup): string =>
  count === undefined ? `+ ${text}` : `+ ${count} ${text}`;

export function applySuit(suit: Suit, message: SuitMessage, now: number): Suit {
  switch (message.name) {
    case "WeaponList": {
      const weapon = message.data;
      // The suit itself is weapon 31, and slots start at 0.
      if (weapon.id < 1 || weapon.id > 30 || weapon.slot < 0) return suit;
      return { ...suit, weapons: { ...suit.weapons, [weapon.id]: weapon } };
    }
    case "CurWeapon": {
      const { state, id, clip } = message.data;
      if (id < 1) return suit.active === 0 ? suit : { ...suit, active: 0 };
      const active = state !== 0 ? id : suit.active;
      if (active === suit.active && suit.clips[id] === clip) return suit;
      return { ...suit, active, clips: suit.clips[id] === clip ? suit.clips : { ...suit.clips, [id]: clip } };
    }
    case "SetFOV":
      return suit.fov === message.data.fov ? suit : { ...suit, fov: message.data.fov };
    case "AmmoX": {
      const { type, count } = message.data;
      return suit.ammo[type] === count ? suit : { ...suit, ammo: { ...suit.ammo, [type]: count } };
    }
    case "AmmoPickup": {
      const { type, count } = message.data;
      return count > 0 ? withPickup(suit, { text: ammoWords(suit.weapons, type), type, count }, now) : suit;
    }
    case "WeapPickup": {
      const weapon = suit.weapons[message.data.id];
      return weapon ? withPickup(suit, { text: weaponWords(weapon.name) }, now) : suit;
    }
    case "ItemPickup":
      return withPickup(suit, { text: itemWords(message.data.item) }, now);
    case "StatusValue": {
      const { index, value } = message.data;
      if (index === RELOAD_SLOT) return suit.reload === value ? suit : { ...suit, reload: value };
      const round = withRound(suit.round, index, value, now);
      const flags = withFlags(suit.flags, index, value, now);
      return round === suit.round && flags === suit.flags ? suit : { ...suit, round, flags };
    }
    case "Flashlight":
      return withLight(suit, message.data);
    case "FlashBat":
      return withLight(suit, { ...suit.light, battery: message.data.battery });
    case "TeamNames":
      return { ...suit, teams: message.data.names };
    case "TeamInfo": {
      const { player, team } = message.data;
      return suit.teamOf[player] === team ? suit : { ...suit, teamOf: { ...suit.teamOf, [player]: team } };
    }
    case "DeathMsg":
    case "SayText":
      return suit;
  }
}

const withLight = (suit: Suit, light: Suit["light"]): Suit =>
  suit.light.on === light.on && suit.light.battery === light.battery ? suit : { ...suit, light };

export function withNumbers(suit: Suit, numbers: HudNumbers): Suit {
  const keys = Object.keys(numbers) as (keyof HudNumbers)[];
  return keys.every((key) => suit.numbers[key] === numbers[key]) ? suit : { ...suit, numbers };
}

/** Team Deathmatch's teams are named for the player models they wear (apps/server, games/hldm/modes TEAM_IDS). */
const TEAM_WORDS: Readonly<Record<string, string>> = { hgrunt: "Soldiers", scientist: "Scientists" };

export const teamWords = (team: string): string =>
  TEAM_WORDS[team.toLowerCase()] ?? team.charAt(0).toUpperCase() + team.slice(1);

/**
 * A player's side in the terms the shared screens colour by: the server's first team is T's (amber here), its second
 * CT's (blue), and in Capture the Flag blue and red. More teams than two have no colour. Where everyone plays alone, all are amber.
 */
export function sideOf(suit: Pick<Suit, "teams" | "teamOf" | "numbers">, player: number): TeamName {
  const team = suit.teamOf[player];
  if (team === "") return "SPECTATOR";
  if (!suit.numbers.teamplay) return "T";
  const at = team === undefined ? -1 : suit.teams.findIndex((name) => name.toLowerCase() === team.toLowerCase());
  return at === 0 ? "T" : at === 1 ? "CT" : "UNASSIGNED";
}

/** A side as Capture the Flag numbers its teams: the server's first is blue, its second red. */
export const flagTeamOf = (side: TeamName | null): FlagTeam | null => (side === "T" ? 0 : side === "CT" ? 1 : null);

/** "the soldiers", "the blue team". */
const theTeam = (id: string): string =>
  `the ${teamWords(id).toLowerCase()}${TEAM_WORDS[id.toLowerCase()] ? "" : " team"}`;

/**
 * What the admin bar offers on Half-Life: no rounds to restart, and only a team match's own two teams to move players
 * between, by the names the server gives them.
 */
export const suitBar = (teams: readonly string[]): BarGame => ({
  ...COUNTER_STRIKE_BAR,
  rounds: false,
  restart: { ...COUNTER_STRIKE_BAR.restart, detail: "Scores and the map timer start over" },
  teams: teams.slice(0, 2).map((id, i) => ({ id, side: i ? "CT" : "T", name: theTeam(id) })),
});

/** Puts each player's side and team in the state the shared screens read, for the players it has and `more`. */
export function withSides(state: MatchState, suit: Suit, more: readonly number[] = []): MatchState {
  const { players } = state;
  let next: Record<number, Player> | undefined;
  for (const index of new Set([
    ...Object.keys(players).map(Number),
    ...Object.keys(suit.teamOf).map(Number),
    ...more,
  ])) {
    const team = sideOf(suit, index);
    const name = suit.teamOf[index];
    const squad = team === "SPECTATOR" ? undefined : suit.numbers.teamplay && name ? teamWords(name) : "";
    const before = players[index];
    if (before?.team === team && before.squad === squad) continue;
    next ??= { ...players };
    next[index] = { frags: 0, deaths: 0, dead: false, bomb: false, vip: false, ...before, team, squad };
  }
  return next ? { ...state, players: next } : state;
}

/** A death for the kill feed. Half-Life never says when someone is back, so nobody is marked dead. */
export function withDeath(
  state: MatchState,
  { killer, victim, weapon }: { killer: number; victim: number; weapon: string },
  now: number,
): MatchState {
  const kill = { killer, victim, weapon, headshot: false, at: now };
  return { ...state, kills: [...state.kills.slice(1 - KILLS_KEPT), kill] };
}

/** Whether we're in the match with a body: spectators keep one health. */
export const alive = (state: MatchState, suit: Suit): boolean =>
  state.hud.health > 0 && suit.numbers.observing === 0 && !suit.numbers.intermission;

const TEAM_TALK = "(TEAM) ";

/**
 * A line of chat. Half-Life's server writes it whole: a mark, "(TEAM) " for a line to the team, the name, ": " and the
 * words. A line that isn't in that form (a plugin's) shows as it came. Null for one with nothing to show.
 */
export function chatDraft(
  { sender, text }: { sender: number; text: string },
  nameOf: (player: number) => string | undefined,
  teamOf: (player: number) => TeamName | undefined,
): ChatDraft | null {
  const line = chatSpans(text)
    .map((span) => span.text)
    .join("");
  const toTeam = line.startsWith(TEAM_TALK);
  const said = toTeam ? line.slice(TEAM_TALK.length) : line;
  const name = nameOf(sender);
  if (name && said.startsWith(`${name}:`)) {
    const words = said.slice(name.length + 1).trim();
    const team = teamOf(sender) ?? null;
    return words ? { sender, name, team, tags: toTeam ? ["team"] : [], spans: [{ text: words, tone: "plain" }] } : null;
  }
  return line ? { sender: 0, name: "", team: null, tags: [], spans: [{ text: line, tone: "plain" }] } : null;
}
