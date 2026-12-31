// Made-up moments of OpenArena matches for the HUD's preview (/dev/openarena), those of design/openarena-hud.html, brought
// about by what the engine would tell the page. Pure, so each moment is tested.
import { numbers, type Numbers } from "../../quake3/hud/preview";
import { CONFIG } from "../../quake3/hud/servertext";
import { readSnap } from "../../quake3/hud/snap";
import { type ArenaState, GAME, OPENARENA } from "./match";

export const MODES = {
  race: { name: "Free for All", type: GAME.freeForAll },
  duel: { name: "Tournament", type: GAME.duel },
  team: { name: "Team Deathmatch", type: GAME.team },
  flags: { name: "Capture the Flag", type: GAME.flags },
  rounds: { name: "Elimination", type: GAME.elimination },
} as const;
export type PreviewMode = keyof typeof MODES;

type Moment = { name: string; mode: PreviewMode; back: string; make: (scene: Scene) => ArenaState };

const RED = 1;
const BLUE = 2;
const WATCHES = 3;
/** Name, head and side in the modes with teams: the player, client 0, is blue. */
const PEOPLE = [
  ["You", "major", BLUE],
  ["Sarge", "sarge", BLUE],
  ["Kyonshi", "kyonshi", BLUE],
  ["Liz", "liz", BLUE],
  ["Tony", "tony", RED],
  ["Skelebot", "skelebot", RED],
  ["Gargoyle", "gargoyle", RED],
  ["Penguin", "penguin", RED],
  ["Sergei", "sergei", BLUE],
  ["Smarine", "smarine", BLUE],
  ["Neko", "neko", BLUE],
  ["Merman", "merman", BLUE],
  ["Beret", "beret", RED],
  ["Assassin", "assassin", RED],
  ["Grism", "grism", RED],
  ["Ayumi", "ayumi", RED],
] as const;
const [SARGE, KYONSHI, LIZ, TONY, SKELEBOT, GARGOYLE, PENGUIN] = [1, 2, 3, 4, 5, 6, 7];
const WORLD = 1022;
const MOD = { shotgun: 1, gauntlet: 2, rocket: 6, plasma: 8, railgun: 10, lightning: 11, lava: 16 };
const PLACES = ["", "Lower Hallway", "Red Base", "Bridge"];

/** 3:18 into a match of ten minutes. */
const TIME = 198_000;
const MINUTES = 10;

/** One match, changed step by step as the engine would tell it. */
class Scene {
  state = OPENARENA.initial();
  private time = TIME;

  constructor(
    readonly mode: PreviewMode,
    private readonly now: number,
    readonly aSide: number,
  ) {
    const { type } = MODES[mode];
    this.config(
      CONFIG.rules,
      `\\g_gametype\\${type}\\fraglimit\\${mode === "race" ? 20 : 40}\\capturelimit\\8\\timelimit\\${MINUTES}\\mapname\\oa_dm1\\sv_hostname\\Think Twice Or Die\\elimination_roundtime\\120`,
    );
    this.config(CONFIG.started, "0");
    PLACES.forEach((name, i) => this.config(CONFIG.places + i, name));
    this.people.forEach(([name, head, side], client) => this.player(client, name, head, side));
  }

  /** Who plays: the first eight are four a side. */
  get people(): (readonly [name: string, head: string, side: number])[] {
    const teams = MODES[this.mode].type >= GAME.team;
    if (this.mode === "duel")
      return PEOPLE.slice(0, 5).map(([n, h], i) => [n, h, i === 0 || i === KYONSHI ? 0 : WATCHES]);
    return PEOPLE.slice(0, this.aSide * 2).map(([n, h, side]) => [n, h, teams ? side : 0]);
  }

  player(client: number, name: string, head: string, side: number, wins = 3, losses = 1) {
    const bot = client % 5 === 0 && client > 0 ? "\\skill\\3" : "";
    return this.config(
      CONFIG.players + client,
      `\\n\\${name}\\t\\${side}\\hmodel\\${head}\\w\\${wins}\\l\\${losses}${bot}`,
    );
  }
  config(index: number, text: string) {
    this.state = OPENARENA.config(this.state, index, text);
    return this;
  }
  score(first: number, second: number) {
    return this.config(CONFIG.first, String(first)).config(CONFIG.second, String(second));
  }
  command(line: string) {
    this.state = OPENARENA.command(this.state, line, this.now);
    return this;
  }
  kill(means: number, victim: number, by: number) {
    this.state = OPENARENA.death(this.state, means, victim, by, this.now);
    return this;
  }
  at(time: number) {
    this.time = time;
    return this;
  }
  snap(given: Numbers = {}) {
    const team = MODES[this.mode].type >= GAME.team ? BLUE : 0;
    const seen = readSnap(numbers({ time: this.time, team, impressive: 0, excellent: 0, ...given }));
    this.state = OPENARENA.snap(this.state, seen!, this.now);
    this.time += 25;
    return this;
  }
  /** The list of scores: a player's frags, accuracy, medals and what they did with the flags, and whether they are out. */
  scores(starts = 0, out: readonly number[] = []) {
    const rows = this.people.map((_, client) => {
      const [score, accuracy, impressive, excellent, defended, assists, captures] = SHEET[client % SHEET.length]!;
      const ping = client % 5 === 0 && client > 0 ? 0 : 24 + client * 7;
      const isOut = out.includes(client) ? 1 : 0;
      return `${client} ${score} ${ping} ${9 - (client % 4)} 0 0 ${accuracy} ${impressive} ${excellent} 0 ${defended} ${assists} 0 ${captures} ${isOut}`;
    });
    return this.command(`scores ${rows.length} 0 0 ${starts} ${rows.join(" ")}`);
  }
  /** What the player's team knows of each other. */
  team(...mates: (readonly [client: number, health: number, weapon: number, place?: number])[]) {
    const list = mates.map(([client, health, weapon, place = 0]) => `${client} ${place} ${health} 25 ${weapon} 0`);
    return this.command(`tinfo ${mates.length} ${list.join(" ")}`);
  }
  mates(kyonshi = 22) {
    const more = [8, 9, 10, 11].filter((client) => client < this.people.length);
    return this.team(
      [SARGE, 130, 3],
      [KYONSHI, kyonshi, 2, 1],
      [LIZ, 75, 7],
      ...more.map((client) => [client, 160 - client * 9, 5] as const),
    );
  }
}
const SHEET: readonly (readonly number[])[] = [
  [14, 38, 1, 1, 3, 1, 2],
  [6, 35, 0, 1, 5, 1, 0],
  [3, 24, 0, 0, 1, 2, 0],
  [11, 33, 1, 0, 0, 0, 1],
  [7, 39, 1, 1, 2, 0, 1],
  [3, 19, 0, 0, 0, 1, 1],
  [2, 18, 0, 0, 1, 0, 0],
  [13, 41, 2, 0, 1, 0, 0],
];

/** A Tournament's frags: seconds in, whether the player got it, and with what. */
const STORY: readonly (readonly [seconds: number, own: boolean, means: number])[] = [
  [41, true, MOD.shotgun],
  [73, false, MOD.railgun],
  [118, false, MOD.rocket],
  [156, true, MOD.railgun],
  [201, true, MOD.shotgun],
  [255, false, MOD.lightning],
  [309, true, MOD.rocket],
  [362, true, MOD.railgun],
];
function duel(scene: Scene, story = STORY, seconds = 380): Scene {
  scene.player(KYONSHI, "Kyonshi", "kyonshi", 0, 5, 4).scores();
  let own = 0;
  for (const [at, mine, means] of story) {
    scene.at(at * 1000).snap({ score: own });
    scene.kill(means, mine ? KYONSHI : 0, mine ? 0 : KYONSHI);
    if (mine) own++;
  }
  const theirs = story.length - own;
  return scene
    .score(Math.max(own, theirs), Math.min(own, theirs))
    .at(seconds * 1000)
    .snap({ score: own, rank: own >= theirs ? 0 : 1, health: 118, armour: 72 });
}

/** What a round of Elimination gives everyone. */
const ALL: Numbers = {
  weapons: [1, 2, 3, 4, 5, 6, 7, 8],
  weapon: 3,
  ammo: { 2: 500, 3: 491, 4: 100, 5: 44, 6: 300, 7: 17, 8: 200 },
};
function round(scene: Scene, seconds: number, out: readonly number[], given: Numbers = {}): Scene {
  const starts = TIME - seconds * 1000;
  return scene
    .score(3, 4)
    .snap(ALL)
    .command(`elimination 3 4 ${starts}`)
    .scores(starts, out)
    .mates(60)
    .snap({ ...ALL, ...given });
}

export const MOMENTS = {
  play: {
    name: "Playing",
    mode: "race",
    back: "play",
    make: (scene) =>
      scene
        .score(14, 12)
        .scores()
        .kill(MOD.railgun, SKELEBOT!, PENGUIN!)
        .kill(MOD.lava, GARGOYLE!, WORLD)
        .kill(MOD.rocket, PENGUIN!, LIZ!)
        .command('chat "Liz^7\u0019: who took the red armour"')
        .command('chat "Penguin^7\u0019: not me :nail:"')
        .snap({ weapon: 3, target: SARGE, pickups: [2] }).state,
  },
  frag: {
    name: "You frag",
    mode: "race",
    back: "fight",
    make: (scene) =>
      scene
        .score(14, 13)
        .scores()
        .snap({ weapon: 3 })
        .kill(MOD.shotgun, SKELEBOT!, 0)
        .kill(MOD.shotgun, SARGE!, 0)
        .snap({ weapon: 3, score: 14, rank: 0, excellent: 1, health: 84, armour: 31 }).state,
  },
  low: {
    name: "In trouble",
    mode: "race",
    back: "low",
    make: (scene) =>
      scene
        .score(14, 12)
        .scores()
        .kill(MOD.plasma, SKELEBOT!, PENGUIN!)
        .snap({
          weapon: 3,
          health: 19,
          armour: 0,
          holdable: 27,
          quad: TIME + 14_000,
          ammo: { 2: 40, 3: 2, 5: 0, 7: 0 },
        }).state,
  },
  dead: {
    name: "You die",
    mode: "race",
    back: "low",
    make: (scene) =>
      scene.score(14, 12).scores().snap().kill(MOD.railgun, 0, PENGUIN!).snap({ move: 3, health: -20 }).state,
  },
  scores: {
    name: "Scoreboard",
    mode: "race",
    back: "fight",
    make: (scene) => scene.score(14, 13).scores().snap({ score: 14, rank: 0 }).state,
  },
  dready: {
    name: "Countdown",
    mode: "duel",
    back: "start",
    make: (scene) =>
      scene
        .player(KYONSHI!, "Kyonshi", "kyonshi", 0, 5, 4)
        .scores()
        .config(CONFIG.warmup, String(TIME + 5000))
        .snap({ weapon: 3 }).state,
  },
  dplay: {
    name: "Playing",
    mode: "duel",
    back: "watch",
    make: (scene) =>
      duel(scene, STORY, 365)
        .at(369_000)
        .snap({ score: 5, rank: 0, pickups: [3] })
        .at(372_000)
        .snap({ score: 5, rank: 0, pickups: [3, 7] })
        .at(380_000)
        .snap({ score: 5, rank: 0, pickups: [3, 7], health: 118, armour: 72 }).state,
  },
  dsudden: {
    name: "Sudden death",
    mode: "duel",
    back: "play",
    make: (scene) => duel(scene, [...STORY.slice(0, 7), [548, false, MOD.shotgun]], 602).state,
  },
  dscores: { name: "Scoreboard", mode: "duel", back: "watch", make: (scene) => duel(scene).state },
  dline: {
    name: "In line",
    mode: "duel",
    back: "play",
    make: (scene) => {
      scene.player(0, "You", "major", WATCHES).player(LIZ!, "Liz", "liz", 0).score(5, 3);
      return scene.scores().snap({ client: LIZ, flags: 4096, score: 5, rank: 0, team: WATCHES }).state;
    },
  },
  tplay: {
    name: "Playing",
    mode: "team",
    back: "fight",
    make: (scene) =>
      scene
        .score(17, 21)
        .scores()
        .mates()
        .snap()
        .kill(MOD.lightning, GARGOYLE!, SARGE!)
        .kill(MOD.rocket, SKELEBOT!, 0)
        .snap({ health: 96, armour: 45 }).state,
  },
  tdead: {
    name: "You die",
    mode: "team",
    back: "round",
    make: (scene) =>
      scene.score(17, 21).scores().mates(64).snap().kill(MOD.rocket, 0, TONY!).snap({ move: 3, health: -9 }).state,
  },
  tscores: {
    name: "Scoreboard",
    mode: "team",
    back: "fight",
    make: (scene) => scene.score(17, 21).scores().mates().snap().state,
  },
  tover: {
    name: "Match over",
    mode: "team",
    back: "won",
    make: (scene) => scene.score(17, 40).scores().mates(100).snap({ move: 5 }).state,
  },
  flag: {
    name: "You have the flag",
    mode: "flags",
    back: "flag",
    make: (scene) =>
      scene
        .score(2, 3)
        .scores()
        .mates()
        .snap()
        .command('print "You got the RED flag!\n"')
        .config(CONFIG.flags, "10")
        .snap({ redFlag: true, health: 91, armour: 64 }).state,
  },
  cscores: {
    name: "Scoreboard",
    mode: "flags",
    back: "flag",
    make: (scene) => scene.score(2, 3).scores().snap().state,
  },
  start: {
    name: "Before a round",
    mode: "rounds",
    back: "start",
    make: (scene) => round(scene, -3, [], { health: 200, armour: 150 }).state,
  },
  round: {
    name: "A round",
    mode: "rounds",
    back: "round",
    make: (scene) =>
      round(scene, 43, [LIZ!])
        .kill(MOD.shotgun, SKELEBOT!, 0)
        .kill(MOD.rocket, PENGUIN!, SARGE!)
        .snap({ ...ALL, health: 142, armour: 88 }).state,
  },
  last: {
    name: "Last one alive",
    mode: "rounds",
    back: "last",
    make: (scene) =>
      round(scene, 92, [1, 2, 3, 8, 9, 10, 11, SKELEBOT!, PENGUIN!, 12, 13, 14, 15], { health: 57, armour: 0 }).state,
  },
  won: {
    name: "A round won",
    mode: "rounds",
    back: "won",
    make: (scene) =>
      round(scene, 111, [1, 2, 3, SKELEBOT!, PENGUIN!, TONY!])
        .kill(MOD.gauntlet, GARGOYLE!, 0)
        .command('print "Red Team eliminated!\n"')
        .score(3, 5)
        .snap({ ...ALL, weapon: 1, health: 34, armour: 0 }).state,
  },
  watch: {
    name: "You are out",
    mode: "rounds",
    back: "watch",
    make: (scene) =>
      round(scene, 69, [0, LIZ!, SKELEBOT!], { client: SARGE, flags: 4096, health: 110, armour: 40, weapon: 7 }).state,
  },
  escores: {
    name: "Scoreboard",
    mode: "rounds",
    back: "round",
    make: (scene) => round(scene, 43, [LIZ!, SKELEBOT!, PENGUIN!]).state,
  },
} as const satisfies Readonly<Record<string, Moment>>;
export type MomentName = keyof typeof MOMENTS;
export const isMoment = (value: unknown): value is MomentName =>
  typeof value === "string" && Object.hasOwn(MOMENTS, value);

/** `aSide` is how many are on each team, 4 or 8. */
export function previewMoment(name: MomentName, now: number, aSide = 4): ArenaState {
  const { mode, make }: Moment = MOMENTS[name];
  return make(new Scene(mode, now, aSide));
}
