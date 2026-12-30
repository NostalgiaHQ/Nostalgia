// Made-up moments of a Half-Life match for the suit's preview (/dev/suit): the server's messages and the client's
// numbers that bring the HUD to each. Pure, so each moment is tested.
import type { PlayerInfo } from "../engine/players";
import { ADMIN_SLOT } from "../match/admin";
import { parseAnnouncement } from "../match/announce";
import type { MessageName } from "../match/messages";
import { apply, initialState, type MatchState, withAnnouncement, withChat } from "../match/state";
import { VOTE_KICK_SLOTS } from "../match/voteKick";
import { RELOAD_SLOT } from "./cannon";
import { type HudNumbers, NO_NUMBERS } from "./client";
import { FLAG_SLOTS, FLAG_STATES, type FlagState } from "./flags";
import type { AmmoKind, SuitMessage } from "./messages";
import { type Phase, PHASES, ROUND_SLOTS } from "./round";
import { applySuit, chatDraft, initialSuit, sideOf, type Suit, withDeath, withNumbers, withSides } from "./state";

export const SUIT_MOMENTS = {
  play: "Free for all",
  team: "Team match",
  select: "Choosing a weapon",
  low: "Hurt and empty",
  down: "Killed",
  watch: "Spectating",
  scores: "Scoreboard",
  teamScores: "Team scoreboard",
  shout: "Announcement",
  instagib: "Instagib",
  countdown: "Last Man Standing: countdown",
  round: "Last Man Standing: a round",
  leak: "Last Man Standing: the leak",
  roundOver: "Last Man Standing: the end",
  roundWatch: "Last Man Standing: out",
  roundScores: "Last Man Standing: scoreboard",
  flags: "Capture the Flag: both at home",
  flagMine: "Capture the Flag: you have theirs",
  flagsAway: "Capture the Flag: they have yours",
  flagDown: "Capture the Flag: yours is dropped",
  flagScore: "Capture the Flag: you score",
  flagScores: "Capture the Flag: scoreboard",
} as const;
export type SuitMoment = keyof typeof SUIT_MOMENTS;
export const isSuitMoment = (value: unknown): value is SuitMoment =>
  typeof value === "string" && Object.hasOwn(SUIT_MOMENTS, value);

export const PREVIEW_ME = 1;
const player = (index: number, name: string, ping: number, model: string, bot = false): PlayerInfo => ({
  index,
  name,
  ping,
  loss: 0,
  me: index === PREVIEW_ME,
  spectator: false,
  model,
  bot,
});
export const SUIT_PLAYERS: PlayerInfo[] = [
  player(1, "Gordon", 24, "hgrunt"),
  player(2, "Barney", 31, "scientist"),
  player(3, "Gina", 47, "hgrunt"),
  player(4, "Dr. Kleiner", 38, "scientist", true),
  player(5, "Otis", 55, "hgrunt"),
];
const SCORES = [
  [1, 18, 11],
  [2, 21, 9],
  [3, 14, 12],
  [4, 9, 15],
  [5, 6, 17],
] as const;

const kind = (type: number, max: number): AmmoKind => ({ type, max });
/** The game's weapons, as its server lists them (dlls/, ItemInfo). */
const WEAPONS: readonly [
  id: number,
  name: string,
  slot: number,
  position: number,
  ammo?: AmmoKind,
  second?: AmmoKind,
][] = [
  [1, "weapon_crowbar", 0, 0],
  [2, "weapon_9mmhandgun", 1, 0, kind(1, 250)],
  [3, "weapon_357", 1, 1, kind(2, 36)],
  [4, "weapon_9mmAR", 2, 0, kind(1, 250), kind(3, 10)],
  [6, "weapon_crossbow", 2, 2, kind(4, 50)],
  [7, "weapon_shotgun", 2, 1, kind(5, 125)],
  [8, "weapon_rpg", 3, 0, kind(6, 5)],
  [9, "weapon_gauss", 3, 1, kind(7, 100)],
  [10, "weapon_egon", 3, 2, kind(7, 100)],
  [11, "weapon_hornetgun", 3, 3, kind(8, 8)],
  [12, "weapon_handgrenade", 4, 0, kind(9, 10)],
  [13, "weapon_tripmine", 4, 2, kind(10, 5)],
  [14, "weapon_satchel", 4, 1, kind(11, 5)],
  [15, "weapon_snark", 4, 3, kind(12, 15)],
];

const bits = (...ids: number[]) => ids.reduce((all, id) => all | (1 << id), 1 << 31);

/** The rounds' moments: the phase, how long it has gone on in tenths of a second, and who is alive, a bit each. */
const ROUNDS: Readonly<Partial<Record<SuitMoment, { phase: Phase; tenths: number; alive: number }>>> = {
  countdown: { phase: "countdown", tenths: 0, alive: 0b11111 },
  round: { phase: "live", tenths: 480, alive: 0b01011 },
  leak: { phase: "leak", tenths: 1210, alive: 0b00011 },
  roundOver: { phase: "over", tenths: 960, alive: 0b00010 },
  roundWatch: { phase: "live", tenths: 720, alive: 0b01010 },
  roundScores: { phase: "live", tenths: 480, alive: 0b01011 },
};

type FlagAt = readonly [state: FlagState, carrier: number, seconds: number, place: number];
const AT_HOME: readonly [FlagAt, FlagAt] = [
  ["home", 0, 0, 0],
  ["home", 0, 0, 100],
];
const MINE: FlagAt = ["carried", PREVIEW_ME, 0, 66];
/** The flags' moments: each flag in turn, blue first. We are blue. What a moment starts from is told first. */
const FLAGS: Readonly<Partial<Record<SuitMoment, readonly (readonly [FlagAt, FlagAt])[]>>> = {
  flags: [AT_HOME],
  flagMine: [AT_HOME, [AT_HOME[0], MINE]],
  flagsAway: [
    [AT_HOME[0], MINE],
    [
      ["carried", 2, 0, 60],
      ["carried", PREVIEW_ME, 0, 29],
    ],
  ],
  flagDown: [
    [["carried", 2, 0, 60], MINE],
    [
      ["dropped", 0, 24, 76],
      ["carried", PREVIEW_ME, 0, 10],
    ],
  ],
  flagScore: [[AT_HOME[0], ["carried", PREVIEW_ME, 0, 2]], AT_HOME],
  flagScores: [[AT_HOME[0], MINE]],
};

const NUMBERS: Readonly<Record<SuitMoment, Partial<HudNumbers>>> = {
  play: {},
  team: { teamplay: true, fragLimit: 50 },
  select: { selecting: 6 },
  low: { fragLimit: 0, secondsLeft: null },
  down: {},
  watch: { observing: 4, watched: 2 },
  scores: { intermission: true },
  teamScores: { intermission: true, teamplay: true, fragLimit: 50 },
  shout: {},
  instagib: { fragLimit: 50, weaponBits: bits(1, 9) },
  countdown: { fragLimit: 10 },
  round: { fragLimit: 10 },
  leak: { fragLimit: 10 },
  roundOver: { fragLimit: 10 },
  roundWatch: { fragLimit: 10, observing: 4, watched: 2 },
  roundScores: { fragLimit: 10, intermission: true },
  flags: { fragLimit: 10, teamplay: true },
  flagMine: { fragLimit: 10, teamplay: true },
  flagsAway: { fragLimit: 10, teamplay: true },
  flagDown: { fragLimit: 10, teamplay: true },
  flagScore: { fragLimit: 10, teamplay: true },
  flagScores: { fragLimit: 10, teamplay: true, intermission: true },
};

export function previewSuit(moment: SuitMoment, now: number): { suit: Suit; match: MatchState } {
  let suit = withNumbers(initialSuit(), {
    ...NO_NUMBERS,
    weaponBits: bits(1, 2, 3, 4, 6, 7, 9, 15),
    secondsLeft: 402,
    fragLimit: 30,
    ...NUMBERS[moment],
  });
  const hear = (message: SuitMessage) => (suit = applySuit(suit, message, now));
  for (const [id, name, slot, position, ammo = null, second = null] of WEAPONS)
    hear({ name: "WeaponList", data: { id, name, slot, position, ammo, second } });
  const empty = moment === "low";
  const counts = empty ? [0, 0, 0] : [150, 4, 12];
  for (const [i, type] of [1, 3, 2].entries()) hear({ name: "AmmoX", data: { type, count: counts[i]! } });
  if (!empty) for (const type of [4, 5, 7, 12]) hear({ name: "AmmoX", data: { type, count: 5 * type } });
  hear({ name: "CurWeapon", data: { state: 1, id: 4, clip: empty ? 0 : 38 } });
  if (moment === "instagib") {
    hear({ name: "CurWeapon", data: { state: 1, id: 9, clip: -1 } });
    hear({ name: "StatusValue", data: { index: RELOAD_SLOT, value: 1000 } });
    // Just fired.
    suit = { ...suit, cannon: { from: now, until: now + 1000 } };
  }
  const round = ROUNDS[moment];
  if (round) {
    const told = [
      [ROUND_SLOTS.tenths, round.tenths],
      [ROUND_SLOTS.playing, 0b11111],
      [ROUND_SLOTS.alive, round.alive],
      [ROUND_SLOTS.winner, round.phase === "over" ? 2 : 0],
      [ROUND_SLOTS.phase, PHASES.indexOf(round.phase)],
    ] as const;
    for (const [index, value] of told) hear({ name: "StatusValue", data: { index, value } });
  }
  const flags = FLAGS[moment];
  flags?.forEach((both, step) => {
    const scored = moment === "flagScore" && step === 1;
    hear({ name: "StatusValue", data: { index: FLAG_SLOTS.scores, value: scored ? 4 : 3 } });
    hear({ name: "StatusValue", data: { index: FLAG_SLOTS.scores + 1, value: 2 } });
    both.forEach(([state, carrier, seconds, place], team) => {
      for (const [part, value] of [place, seconds, carrier, FLAG_STATES.indexOf(state)].entries())
        hear({ name: "StatusValue", data: { index: FLAG_SLOTS.flags + team * 4 + 3 - part, value } });
    });
  });
  hear({ name: "Flashlight", data: { on: moment === "play", battery: moment === "play" ? 64 : 100 } });
  if (suit.numbers.teamplay) {
    const names = flags ? ["blue", "red"] : ["hgrunt", "scientist"];
    hear({ name: "TeamNames", data: { names } });
    for (const { index, model } of SUIT_PLAYERS)
      hear({ name: "TeamInfo", data: { player: index, team: names[model === "hgrunt" ? 0 : 1]! } });
  }
  if (moment === "watch") hear({ name: "TeamInfo", data: { player: PREVIEW_ME, team: "" } });
  if (moment === "play" || moment === "team") {
    hear({ name: "AmmoPickup", data: { type: 4, count: 5 } });
    hear({ name: "ItemPickup", data: { item: "item_longjump" } });
  }

  let match = initialState();
  const send = <N extends MessageName>(name: N, data: unknown) =>
    (match = apply(match, { name, data } as Parameters<typeof apply>[1], now));
  // Rounds are won a few at a time.
  for (const [index, frags, deaths] of SCORES)
    send("ScoreInfo", { player: index, frags: round ? Math.floor(frags / 5) : frags, deaths, teamId: 0 });
  send("Health", { health: moment === "down" ? 0 : suit.numbers.observing ? 1 : empty ? 14 : 72 });
  send("Battery", { armor: empty ? 0 : 45 });
  send("StatusValue", { index: ADMIN_SLOT, value: moment === "watch" ? 1 : 0 });
  send("StatusValue", { index: VOTE_KICK_SLOTS.state, value: 1 });
  match = withSides(match, suit);
  match = withDeath(match, { killer: 2, victim: 5, weapon: "gauss" }, now);
  match = withDeath(match, { killer: 1, victim: 4, weapon: "9mmAR" }, now);
  if (moment === "down") match = withDeath(match, { killer: 2, victim: 1, weapon: "crossbow" }, now);
  const said = chatDraft(
    { sender: 3, text: "\u0002Gina: the crossbow is back up top :)\n" },
    (index) => SUIT_PLAYERS.find((p) => p.index === index)?.name,
    (index) => sideOf(suit, index),
  );
  if (said) match = withChat(match, said, now);
  const shout = moment === "shout" ? parseAnnouncement("Gordon: Godlike!") : null;
  if (shout) match = withAnnouncement(match, shout, now);
  return { suit, match };
}
