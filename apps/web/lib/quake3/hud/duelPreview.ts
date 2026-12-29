// Made-up moments of a duel for the HUD's preview (/dev/arena?mode=duel), brought about by what the engine would tell the
// page. Pure, so each moment is tested.
import { type HudState, initialHud, withCommand, withConfig, withDeath, withSnap } from "./match";
import { numbers, type Numbers } from "./preview";
import { CONFIG } from "./servertext";
import { readSnap } from "./snap";

export const DUEL_MOMENTS = {
  wait: "Waiting",
  count: "Countdown",
  play: "Playing",
  frag: "You frag",
  dead: "You die",
  sudden: "Sudden death",
  scores: "Scoreboard",
  over: "Match over",
  watch: "In line, watching",
} as const;
export type DuelMoment = keyof typeof DUEL_MOMENTS;
export const isDuelMoment = (value: unknown): value is DuelMoment =>
  typeof value === "string" && Object.hasOwn(DUEL_MOMENTS, value);

const MINUTES = 10;
const MOD = { rocket: 6, railgun: 10, lightning: 11, lava: 16 };
/** The minute, who fragged, and how. 0 is the player, 1 the opponent, and 1022 the map. */
type Told = readonly [minute: number, by: number, means: number];
const EARLY: readonly Told[] = [
  [0.3, 0, MOD.rocket],
  [0.7, 1, MOD.railgun],
  [1, 0, MOD.lightning],
  [1.25, 0, MOD.rocket],
  [1.5, 1, MOD.rocket],
  [1.8, 0, MOD.railgun],
  [2, 1, MOD.lightning],
  [2.2, 0, MOD.rocket],
  [2.45, 0, MOD.rocket],
  [2.7, 1, MOD.railgun],
  [2.95, 1, MOD.rocket],
  [3.15, 0, MOD.lightning],
];
const LATE: readonly Told[] = [
  [3.9, 1, MOD.railgun],
  [4.5, 1, MOD.rocket],
  [5.2, 0, MOD.rocket],
  [6, 1, MOD.lightning],
  [7.4, 0, MOD.railgun],
  [8.8, 1, MOD.rocket],
];
const scoreOf = (told: readonly Told[], who: number) => told.filter(([, by]) => by === who).length;

const player = (name: string, head: string, waits: boolean, wins: number, losses: number) =>
  `\\n\\${name}\\t\\${waits ? 3 : 0}\\hmodel\\${head}\\w\\${wins}\\l\\${losses}`;
const row = (client: number, score: number, ping: number, accuracy: number, medals: string) =>
  `${client} ${score} ${ping} 9 0 0 ${accuracy} ${medals} 0 0 0 0`;

type Scene = {
  told?: readonly Told[];
  minute?: number;
  /** The warm-up's end on the server's clock, or -1 to wait for an opponent. */
  warmup?: number;
  /** The player waits in line behind Sarge while Krusade plays in their place. */
  waits?: boolean;
  snap?: Numbers;
};

/** A duel under way: the player, client 0, against Visor. */
export function duel(
  now: number,
  { told = EARLY, minute = 3.3, warmup, waits = false, snap = {} }: Scene = {},
): HudState {
  const alone = warmup === -1;
  const scores = [scoreOf(told, 0), scoreOf(told, 1)] as const;
  const [mine, theirs] = scores;
  const best = Math.max(mine, theirs);
  const config: [number, string][] = [
    [
      CONFIG.rules,
      `\\g_gametype\\1\\fraglimit\\0\\timelimit\\${MINUTES}\\mapname\\q3tourney2\\sv_hostname\\Rocket Lunch Break`,
    ],
    [CONFIG.started, "0"],
    [CONFIG.first, String(best)],
    [CONFIG.second, alone ? "-9999" : String(Math.min(mine, theirs))],
    [CONFIG.players, player("You", "major", waits, 2, 0)],
    ...(alone
      ? []
      : ([
          [CONFIG.players + 1, player("Visor", "visor", false, 1, 1)],
          [CONFIG.players + 2, player("Sarge", "sarge", true, 0, 1)],
          [CONFIG.players + 4, player("Krusade", "sarge/krusade", !waits, 0, 1)],
        ] satisfies [number, string][])),
  ];
  let state = config.reduce((made, [index, text]) => withConfig(made, index, text), initialHud());
  const at = (minutes: number, given: Numbers = {}) => {
    const place = waits ? { client: 1, flags: 4096, score: theirs, rank: theirs >= mine ? 0 : 1 } : {};
    const own = { score: mine, rank: mine >= theirs ? 0 : 1, ...place };
    const tied = !alone && mine === theirs ? 0x4000 : 0;
    const values = numbers({ time: Math.round(minutes * 60_000), armour: 75, ...own, rank: own.rank | tied, ...given });
    state = withSnap(state, readSnap(values)!, now);
  };
  // The one who plays in the waiting player's place.
  const client = (who: number) => (who === 0 && waits ? 4 : who);
  for (const [minutes, by, means] of told) {
    at(minutes);
    state = withDeath(state, means, client(1 - by), client(by), now);
  }
  const waiting = waits
    ? [row(2, 0, 47, 0, "0 0 0"), row(0, 0, 24, 0, "0 0 0")]
    : [row(2, 0, 47, 0, "0 0 0"), row(4, 0, 55, 0, "0 0 0")];
  const rows = alone
    ? [row(0, 0, 24, 0, "0 0 0")]
    : [row(client(0), mine, 24, 41, "1 2 0"), row(1, theirs, 31, 38, "3 0 0"), ...waiting];
  state = withCommand(state, `scores ${rows.length} 0 0 ${rows.join(" ")}`, now);
  if (warmup !== undefined) state = withConfig(state, CONFIG.warmup, String(warmup));
  at(minute, snap);
  return { ...state, card: null };
}

export function previewDuel(moment: DuelMoment, now: number): HudState {
  const all = [...EARLY, ...LATE];
  switch (moment) {
    case "wait":
      return duel(now, { told: [], minute: 0.5, warmup: -1, snap: { armour: 0 } });
    case "count":
      return duel(now, { told: [], minute: 0.3, warmup: 21_000 });
    case "play": {
      // The armour 13 seconds ago, and the mega health 8.
      const took = (state: HudState, minute: number, pickups: readonly number[]) =>
        withSnap(state, readSnap(numbers({ time: minute * 60_000, score: 7, rank: 0, pickups }))!, now);
      let state = duel(now, { minute: 3.05 });
      state = took(state, 3.1, [2]);
      state = took(state, 3.18, [2, 7]);
      state = took(state, 3.3, [2, 7]);
      return { ...state, pickup: null };
    }
    case "frag": {
      const state = withDeath(duel(now), MOD.rocket, 1, 0, now);
      const snap = numbers({ time: 3.33 * 60_000, score: 8, rank: 0, excellent: 3, health: 84, armour: 41 });
      return withSnap(state, readSnap(snap)!, now);
    }
    case "dead": {
      const state = withConfig(withDeath(duel(now), MOD.railgun, 0, 1, now), CONFIG.second, "6");
      const snap = numbers({ time: 3.53 * 60_000, score: 7, rank: 0, move: 3, health: -20 });
      return withSnap(state, readSnap(snap)!, now);
    }
    case "sudden":
      return duel(now, { told: all, minute: 10.4, snap: { health: 62, armour: 20 } });
    case "over":
      return duel(now, { told: [...all, [10.6, 0, MOD.railgun]], minute: 10.6, snap: { move: 5 } });
    case "watch":
      return duel(now, { told: all.slice(0, -1), minute: 7.75, waits: true, snap: { health: 91, armour: 50 } });
    case "scores":
      return duel(now);
  }
}
