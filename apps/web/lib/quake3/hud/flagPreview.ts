// Made-up moments of a Capture the Flag for the HUD's preview (/dev/arena?mode=flags), brought about by what the engine
// would tell the page. Pure, so each moment is tested.
import { type HudState, withCommand, withConfig, withDeath, withSnap } from "./match";
import { numbers, type Numbers } from "./preview";
import { CONFIG } from "./servertext";
import { readSnap } from "./snap";
import { TEAM_TIME, teamMatch } from "./teamPreview";

export const FLAG_MOMENTS = {
  play: "Both home",
  mate: "Teammate has theirs",
  taken: "They have yours",
  have: "You have theirs",
  both: "Both flags away",
  busy: "Everything at once",
  down: "Your flag dropped",
  score: "You score",
  told: "A teammate scores",
  dead: "You die",
  watch: "Watching",
  scores: "Scoreboard",
  over: "Match over",
} as const;
export type FlagMoment = keyof typeof FLAG_MOMENTS;
export const isFlagMoment = (value: unknown): value is FlagMoment =>
  typeof value === "string" && Object.hasOwn(FLAG_MOMENTS, value);

const BLUE = 2;
const RAILGUN = 10;
const RULES = "\\g_gametype\\4\\capturelimit\\8\\timelimit\\15\\mapname\\q3ctf1\\sv_hostname\\Rocket Lunch Break";
/** Client, score, ping, and what they did for the team: defended, assists, captures. */
const row = (client: number, score: number, ping: number, defended: number, assists: number, captures: number) =>
  `${client} ${score} ${ping} 9 0 0 30 0 0 0 ${defended} ${assists} 0 ${captures}`;
const SCORES = [
  row(0, 41, 24, 1, 1, 1),
  row(2, 33, 51, 0, 2, 1),
  row(4, 30, 27, 1, 0, 1),
  row(1, 26, 38, 4, 0, 0),
  row(3, 22, 31, 3, 1, 0),
  row(5, 9, 66, 0, 0, 0),
];

type Scene = { red?: number; blue?: number; watches?: boolean };
/** A match with the player, client 0, on blue. `teamMatch` has the same people. */
export function flagMatch(now: number, { red = 1, blue = 2, watches = false }: Scene = {}): HudState {
  let state = withConfig(teamMatch(now, { red, blue }), CONFIG.rules, RULES);
  if (watches) state = withConfig(state, CONFIG.players, "\\n\\You\\t\\3\\hmodel\\visor");
  state = withConfig(state, CONFIG.flags, "00");
  return withCommand(state, `scores ${SCORES.length} ${red} ${blue} ${SCORES.join(" ")}`, now);
}

export function previewFlags(moment: FlagMoment, now: number): HudState {
  const start = flagMatch(now, {
    ...(moment === "over" && { red: 5, blue: 8 }),
    ...((moment === "score" || moment === "told") && { blue: 3 }),
    watches: moment === "watch",
  });
  const snap = (state: HudState, given: Numbers = {}) =>
    withSnap(state, readSnap(numbers({ time: TEAM_TIME + 25, team: BLUE, ...given }))!, now);
  /** The server names who took a flag just before it says that it is gone. */
  const takes = (state: HudState, name: string, flag: "RED" | "BLUE", both: string) =>
    withConfig(withCommand(state, `print "${name}^7 got the ${flag} flag!\n"`, now), CONFIG.flags, both);
  switch (moment) {
    case "mate":
      return snap(takes(start, "Krusade", "RED", "10"));
    case "taken":
      return snap(takes(start, "Visor", "BLUE", "01"));
    case "have":
      return snap(takes(start, "You", "RED", "10"), { redFlag: true, health: 84, armour: 41 });
    case "both":
      return snap(takes(takes(start, "Visor", "BLUE", "01"), "You", "RED", "11"), {
        redFlag: true,
        health: 61,
        armour: 22,
      });
    case "busy": {
      const taken = takes(takes(start, "Visor", "BLUE", "01"), "You", "RED", "11");
      const hurt = withCommand(taken, "tinfo 3 0 4 61 22 5 128 1 3 24 0 7 0 2 1 62 0 3 0", now);
      return withCommand(
        snap(hurt, { redFlag: true, quad: TEAM_TIME + 20_000 }),
        'cp "Anarki^7 joined the red team."',
        now,
      );
    }
    case "down": {
      const fragged = withDeath(takes(start, "Visor", "BLUE", "01"), RAILGUN, 4, 1, now);
      return snap(withConfig(fragged, CONFIG.flags, "02"), { time: TEAM_TIME + 7000 });
    }
    case "score":
      return snap(start, { captures: 1, health: 61, armour: 22 });
    case "told":
      return withCommand(start, 'print "Krusade^7 captured the RED flag!\n"', now);
    case "dead": {
      const has = snap(takes(start, "You", "RED", "10"), { redFlag: true });
      const died = withConfig(withDeath(has, RAILGUN, 0, 3, now), CONFIG.flags, "20");
      return snap(died, { time: TEAM_TIME + 1000, move: 3, health: -20 });
    }
    case "watch":
      return snap(takes(start, "Krusade", "RED", "10"), { client: 2, flags: 4096, redFlag: true, health: 91 });
    case "over":
      return snap(start, { move: 5 });
    case "play":
    case "scores":
      return start;
  }
}
