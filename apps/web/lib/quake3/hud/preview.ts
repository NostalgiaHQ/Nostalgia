// Made-up moments of a Free for All match for the HUD's preview (/dev/arena), brought about by what the engine would
// tell the page. Pure, so each moment is tested.
import { type HudState, initialHud, withCommand, withConfig, withDeath, withSnap } from "./match";
import { CONFIG } from "./servertext";
import { EVENT, readSnap, SNAP_LENGTH, SNAP_VERSION } from "./snap";

export const ARENA_MOMENTS = {
  play: "Playing",
  frag: "You frag someone",
  low: "In trouble",
  dead: "You die",
  scores: "Scoreboard",
  over: "The match is over",
  vote: "A vote",
  watch: "Watching",
} as const;
export type ArenaMoment = keyof typeof ARENA_MOMENTS;
export const isArenaMoment = (value: unknown): value is ArenaMoment =>
  typeof value === "string" && Object.hasOwn(ARENA_MOMENTS, value);

export type Numbers = {
  time?: number;
  client?: number;
  move?: number;
  flags?: number;
  weapon?: number;
  target?: number;
  health?: number;
  armour?: number;
  holdable?: number;
  weapons?: readonly number[];
  score?: number;
  rank?: number;
  team?: number;
  impressive?: number;
  excellent?: number;
  humiliation?: number;
  captures?: number;
  defence?: number;
  quad?: number;
  redFlag?: boolean;
  blueFlag?: boolean;
  ammo?: Readonly<Record<number, number>>;
  /** Items picked up since the start, of which the engine tells the last two. */
  pickups?: readonly number[];
};

/** The engine's numbers for a snapshot (cl_web.c), for player 0. */
export function numbers(given: Numbers = {}): Int32Array {
  const values = new Int32Array(SNAP_LENGTH);
  const { time = 0, client = 0, move = 0, flags = 0, weapon = 5, target = -1, pickups = [] } = given;
  values.set([SNAP_VERSION, time, 0, client, move, flags, weapon, weapon, target, pickups.length]);
  pickups.forEach((item, n) => {
    values[10 + (n & 1)] = EVENT.pickup | ((n & 3) << 8);
    values[12 + (n & 1)] = item;
  });
  const carried = (given.weapons ?? [1, 2, 3, 5, 7]).reduce((bits, id) => bits | (1 << id), 0);
  values.set([given.health ?? 125, given.holdable ?? 0, carried, given.armour ?? 75], 16);
  values.set([given.score ?? 12, 0, given.rank ?? 1, given.team ?? 0], 32);
  values.set([given.impressive ?? 1, given.excellent ?? 2], 41);
  values[45] = given.humiliation ?? 0;
  values[43] = given.defence ?? 0;
  values[46] = given.captures ?? 0;
  values[49] = given.quad ?? 0;
  // One who has a flag has it without end.
  values[55] = given.redFlag ? 0x7fffffff : 0;
  values[56] = given.blueFlag ? 0x7fffffff : 0;
  for (const [id, shots] of Object.entries({ 1: -1, 2: 88, 3: 12, 5: 18, 7: 9, ...given.ammo }))
    values[64 + Number(id)] = shots;
  return values;
}

const PLAYERS = [
  ["You", "major"],
  ["Visor", "visor"],
  ["Sarge", "sarge"],
  ["Daemia", "major/daemia"],
  ["Krusade", "sarge/krusade"],
] as const;
const row = (client: number, score: number, ping: number, minutes: number, accuracy: number, medals: string) =>
  `${client} ${score} ${ping} ${minutes} 0 0 ${accuracy} ${medals} 0 0 0 0`;
export const SCORES = [
  "scores 5 0 0",
  row(1, 13, 31, 9, 38, "4 0 0"),
  row(0, 12, 24, 9, 41, "1 2 0"),
  row(2, 11, 47, 8, 33, "0 1 0"),
  row(3, 7, 38, 6, 27, "0 0 1"),
  row(4, 3, 55, 4, 19, "0 0 0"),
].join(" ");

/** 6:42 before the end of a match of 15 minutes. */
const TIME = 15 * 60_000 - 402_000;
const MOD = { shotgun: 1, gauntlet: 2, rocket: 6, splash: 7, plasma: 8, railgun: 10, lava: 16 };

/** A match under way, seen by player 0. */
export function match(now: number): HudState {
  const config: [number, string][] = [
    [CONFIG.rules, "\\g_gametype\\0\\fraglimit\\20\\timelimit\\15\\mapname\\q3dm17\\sv_hostname\\Rocket Lunch Break"],
    [CONFIG.first, "13"],
    [CONFIG.second, "12"],
    [CONFIG.started, "0"],
    ...PLAYERS.map(([name, head], i): [number, string] => [CONFIG.players + i, `\\n\\${name}\\t\\0\\hmodel\\${head}`]),
  ];
  let state = config.reduce((made, [index, text]) => withConfig(made, index, text), initialHud());
  state = withCommand(state, SCORES, now);
  return withSnap(state, readSnap(numbers({ time: TIME }))!, now);
}

export function previewArena(moment: ArenaMoment, now: number): HudState {
  const start = match(now);
  const snap = (state: HudState, given: Numbers) =>
    withSnap(state, readSnap(numbers({ time: TIME + 25, ...given }))!, now);
  const kill = (state: HudState, means: number, victim: number, by: number) => withDeath(state, means, victim, by, now);
  switch (moment) {
    case "play": {
      let state = kill(start, MOD.railgun, 3, 1);
      state = kill(state, MOD.lava, 4, 1022);
      state = kill(state, MOD.splash, 1, 2);
      state = withCommand(state, 'chat "Daemia^7\u0019: ^2who took the red armour >:("', now);
      state = withCommand(state, 'chat "Krusade^7\u0019: ^2not me :rocket: I was in the void xD"', now);
      return snap(state, { pickups: [2], target: 2 });
    }
    case "frag": {
      const state = withConfig(withConfig(start, CONFIG.first, "14"), CONFIG.second, "13");
      const frags = kill(kill(kill(state, MOD.splash, 1, 2), MOD.rocket, 3, 0), MOD.rocket, 2, 0);
      return snap(frags, { score: 14, rank: 0, excellent: 3, health: 84, armour: 41, ammo: { 5: 16 } });
    }
    case "low":
      return snap(kill(kill(start, MOD.plasma, 3, 2), MOD.gauntlet, 4, 1), {
        health: 22,
        armour: 0,
        holdable: 27,
        quad: TIME + 14_000,
        ammo: { 2: 40, 3: 0, 5: 3, 7: 0 },
      });
    case "dead":
      return snap(kill(kill(start, MOD.gauntlet, 4, 1), MOD.railgun, 0, 2), { move: 3, health: -20 });
    case "over":
      return snap(start, { move: 5 });
    case "vote":
      return [
        [CONFIG.voteEnds, "1"],
        [CONFIG.vote, "map q3dm7"],
        [CONFIG.voteYes, "2"],
        [CONFIG.voteNo, "1"],
      ].reduce((state, [index, text]) => withConfig(state, index as number, text as string), start);
    case "watch":
      return snap(start, { client: 2, flags: 4096, team: 3 });
    case "scores":
      return start;
  }
}
