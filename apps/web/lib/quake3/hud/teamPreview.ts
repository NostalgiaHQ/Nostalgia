// Made-up moments of a Team Deathmatch for the HUD's preview (/dev/arena?mode=team), brought about by what the engine
// would tell the page. Pure, so each moment is tested.
import { type HudState, initialHud, withCommand, withConfig, withDeath, withSnap } from "./match";
import { numbers, type Numbers } from "./preview";
import { CONFIG } from "./servertext";
import { readSnap } from "./snap";

export const TEAM_MOMENTS = {
  play: "Playing",
  help: "Teammate in trouble",
  frag: "You frag",
  dead: "You die",
  say: "Team chat",
  full: "Eight a side",
  watch: "Watching",
  sides: "Choose a side",
  scores: "Scoreboard",
  over: "Match over",
} as const;
export type TeamMoment = keyof typeof TEAM_MOMENTS;
export const isTeamMoment = (value: unknown): value is TeamMoment =>
  typeof value === "string" && Object.hasOwn(TEAM_MOMENTS, value);

/** 6:42 before the end of a match of 15 minutes. */
export const TEAM_TIME = 15 * 60_000 - 402_000;
const MOD = { rocket: 6, plasma: 8, railgun: 10, lightning: 11 };
const PLACES = ["", "Red Armor", "Quad", "Upper Hallway", "Rocket Launcher Room"];
const RED = 1;
const BLUE = 2;
type Person = readonly [name: string, team: number, head: string];
/** The player, client 0, is on blue. */
const PEOPLE: readonly Person[] = [
  ["You", BLUE, "visor"],
  ["Daemia", BLUE, "major/daemia"],
  ["Krusade", BLUE, "sarge/krusade"],
  ["Sarge", RED, "sarge"],
  ["Visor", RED, "visor"],
  ["Anarki", RED, "*james"],
];
const MORE: readonly Person[] = [
  "Grunt",
  "Hunter",
  "Klesk",
  "Lucy",
  "Major",
  "Orbb",
  "Ranger",
  "Razor",
  "Slash",
  "Uriel",
].map((name, i) => [name, i % 2 ? RED : BLUE, "major"]);

const row = (client: number, score: number, ping: number, accuracy: number, medals: string) =>
  `${client} ${score} ${ping} 9 0 0 ${accuracy} ${medals} 0 0 0 0`;
const SCORES = [
  row(0, 14, 24, 41, "0 2 0"),
  row(3, 11, 31, 38, "0 1 0"),
  row(1, 10, 38, 36, "2 0 0"),
  row(4, 9, 27, 44, "1 0 0"),
  row(2, 7, 51, 29, "0 0 0"),
  row(5, 4, 66, 22, "0 0 0"),
];
/** The team as the server tells it: client, place, health, armour, weapon, power-ups. */
const team = (...mates: (readonly number[])[]) =>
  `tinfo ${mates.length} ${mates.map((mate) => mate.join(" ")).join(" ")}`;
const WELL = [
  [0, 4, 125, 75, 5, 0],
  [1, 4, 100, 50, 7, 0],
  [2, 1, 62, 0, 3, 0],
];

type Scene = { red?: number; blue?: number; people?: readonly Person[]; snap?: Numbers };
export function teamMatch(now: number, { red = 24, blue = 31, people = PEOPLE, snap = {} }: Scene = {}): HudState {
  const config: [number, string][] = [
    [CONFIG.rules, "\\g_gametype\\3\\fraglimit\\50\\timelimit\\15\\mapname\\q3dm7\\sv_hostname\\Rocket Lunch Break"],
    [CONFIG.first, String(red)],
    [CONFIG.second, String(blue)],
    [CONFIG.started, "0"],
    ...PLACES.map((name, i): [number, string] => [CONFIG.places + i, name]),
    ...people.map(([name, side, head], i): [number, string] => [
      CONFIG.players + i,
      `\\n\\${name}\\t\\${side}\\hmodel\\${head}`,
    ]),
  ];
  let state = config.reduce((made, [index, text]) => withConfig(made, index, text), initialHud());
  state = withCommand(state, `scores ${SCORES.length} ${red} ${blue} ${SCORES.join(" ")}`, now);
  state = withCommand(state, team(...WELL), now);
  return withSnap(state, readSnap(numbers({ time: TEAM_TIME, team: BLUE, ...snap }))!, now);
}

export function previewTeam(moment: TeamMoment, now: number): HudState {
  const start = teamMatch(now);
  const snap = (state: HudState, given: Numbers) =>
    withSnap(state, readSnap(numbers({ time: TEAM_TIME + 25, team: BLUE, ...given }))!, now);
  const kill = (state: HudState, means: number, victim: number, by: number) => withDeath(state, means, victim, by, now);
  switch (moment) {
    case "play":
      return snap(kill(kill(start, MOD.plasma, 2, 4), MOD.railgun, 3, 1), { target: 4 });
    case "help": {
      const hurt = team(WELL[0]!, [1, 3, 24, 0, 7, 0], [2, 2, 125, 100, 5, 1 << 1]);
      return kill(kill(withCommand(start, hurt, now), MOD.lightning, 0, 3), MOD.rocket, 5, 2);
    }
    case "frag": {
      const frags = kill(kill(withConfig(start, CONFIG.second, "32"), MOD.rocket, 5, 2), MOD.rocket, 4, 0);
      return snap(frags, { excellent: 3, health: 84, armour: 41, ammo: { 5: 16 } });
    }
    case "dead":
      return snap(kill(kill(start, MOD.rocket, 5, 2), MOD.railgun, 0, 4), { move: 3, health: -20 });
    case "say": {
      const said = withCommand(start, 'tchat "\u0019(Daemia^7\u0019) (Rocket Launcher Room)\u0019: ^5quad in 20"', now);
      return withCommand(said, 'tchat "\u0019(Krusade^7\u0019) (Red Armor)\u0019: ^5on my way ;)"', now);
    }
    case "full": {
      const people = [...PEOPLE, ...MORE];
      const mates = people.flatMap(([, side], client) =>
        side === BLUE ? [[client, 1, 125 - client * 7, 20, 5, 0]] : [],
      );
      return withCommand(teamMatch(now, { people }), team(...mates), now);
    }
    case "watch":
      return teamMatch(now, {
        people: PEOPLE.map((one, i) => (i === 0 ? ["You", 3, "visor"] : one)),
        snap: { client: 2, flags: 4096, health: 91, armour: 50 },
      });
    case "over":
      return teamMatch(now, { red: 43, blue: 50, snap: { move: 5 } });
    case "sides":
    case "scores":
      return start;
  }
}
