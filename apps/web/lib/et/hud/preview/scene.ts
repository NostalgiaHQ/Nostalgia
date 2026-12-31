// A made-up match for the preview, told in the engine's own words (its numbers, the server's texts) and read by the same
// steps as a real one: so what a preview shows is what the HUD would show.
import { classNumber, type ClassName, type Side, teamOf } from "../classes";
import { CS } from "../config";
import type { GameMap } from "../map";
import type { Mark, Mate } from "../marks";
import { initialMatch, type Match, withConfig, withHud, withLine, withMap, withMarks } from "../match";
import { GAME, HUD_NAMES, type HudName, type HudNumbers, METRES } from "../numbers";
import { type Levels, NO_LEVELS, SKILLS } from "../skills";
import type { Spotted, SpottedKind } from "../spotted";
import { type Cast, GUNS, type Man, people, WATCHING, YOU } from "./people";
import { TOWN } from "./town";

/** The game's units of so many metres on the town: x to the east, y to the north. */
export const unitsAt = ([x, y]: readonly [number, number]): { x: number; y: number; z: number } => ({
  x: Math.round(x / METRES),
  y: Math.round((TOWN.height - y) / METRES),
  z: 0,
});
/** A heading as the engine tells it. */
export const yawOf = (heading: number): number => ((90 - heading) * 10 + 3600) % 3600;

/* ---- The map ---- */

interface Site {
  name: string;
  at: readonly [number, number];
  entity: number;
  kind: "take" | "destroy" | "build" | "post" | "cabinet";
  main: boolean;
  /** Its number in the map's list; 0: not in it. */
  goal: number;
}
export const WALL = { entity: 101, at: [126, 80] } as const;
const SITES: readonly Site[] = [
  { name: "Old City flag", at: [64, 72], entity: 100, kind: "take", main: true, goal: 1 },
  { name: "Old City wall", at: WALL.at, entity: WALL.entity, kind: "destroy", main: true, goal: 2 },
  { name: "North gun", at: [188, 36], entity: 102, kind: "destroy", main: true, goal: 3 },
  { name: "South gun", at: [190, 110], entity: 103, kind: "destroy", main: true, goal: 4 },
  { name: "Old City water pump", at: [81, 83], entity: 104, kind: "build", main: false, goal: 5 },
  { name: "Oasis water pump", at: [46, 42], entity: 105, kind: "build", main: false, goal: 6 },
  { name: "Axis command post", at: [115, 35], entity: 106, kind: "post", main: false, goal: 7 },
  { name: "Old City cabinet", at: [57, 72], entity: 107, kind: "cabinet", main: false, goal: 0 },
  { name: "Garrison cabinet", at: [205, 64], entity: 108, kind: "cabinet", main: false, goal: 0 },
];
const FLAGS = { take: 0, destroy: 1, build: 2, post: 64 | 1, cabinet: 32 } as const;

const TASKS: Readonly<Record<Side, readonly string[]>> = {
  allies: [
    "Your side starts here while it holds the flag.",
    "Put dynamite at the wall, then arm it with the pliers. An engineer has both.",
    "Behind the wall. An engineer blows it up with dynamite.",
    "Behind the wall. An engineer blows it up with dynamite.",
    "Built, it lowers the water: a second way under the wall.",
    "Built, it lowers the water: a second way under the wall.",
    "Theirs charges the Axis faster. Satchel or dynamite, then build yours.",
  ],
  axis: [
    "The Allies start here while they hold the flag. Take it back.",
    "Keep their engineers away from it. Armed dynamite can be defused with the pliers.",
    "It must stand when the time is up. Defuse what they arm.",
    "It must stand when the time is up. Defuse what they arm.",
    "Built, it opens a way under the wall. Blow it up.",
    "Built, it opens a way under the wall. Blow it up.",
    "Yours charges your side faster. Keep it standing.",
  ],
};
const goalLines = (side: Side, i: number): string[] => [
  i < 4 ? "Primary objective:" : "Secondary objective:",
  TASKS[side][i]!,
];

const MAP: GameMap = {
  name: "preview",
  title: "Oasis",
  gameType: 2,
  bounds: { left: 0, top: TOWN.height / METRES, right: TOWN.width / METRES, bottom: 0 },
  layers: [],
  pictures: ["preview"],
  briefing: {
    allies:
      "The Axis hold two heavy guns behind the wall of this oasis town. Take the Old City, blow up the wall, then both guns, before the time is up.",
    axis: "The Allies come from the west for the two heavy guns behind the wall. Keep the wall and the guns until the time is up.",
    watch:
      "The Allies attack from the west. They need to blow up the wall and both guns. The Axis hold out until the time is up.",
  },
  objectives: TASKS.allies.map((_, i) => ({ axis: goalLines("axis", i), allies: goalLines("allies", i) })),
  charging: new Set([5, 53, 12, 15, 19, 22, 26, 27, 29, 34, 43, 51, 52]),
  banks: new Map(),
  chargeTimes: { axis: [20000, 30000, 20000, 40000, 30000], allies: [20000, 30000, 20000, 40000, 30000] },
};

/* ---- The scene ---- */

/** The levels of the player, and of one who has played long. */
export const LEVELS: Levels = { ...NO_LEVELS, engineering: 1, battlesense: 1, lightweapons: 2 };
export const VETERAN: Levels = { ...NO_LEVELS, heavyweapons: 1, battlesense: 2, lightweapons: 4 };

export interface Scene extends Cast {
  /** The side one plays on; null: has just come, and is on none. */
  on: Side | null;
  cls: ClassName;
  levels: Levels;
  /** Papers to carry: two men have some. */
  papers: boolean;
  /** Lives are counted. */
  lives: boolean;
  /** Before the match. */
  early: boolean;
  over: boolean;
  /** The Old City, where one wants to start, belongs to the Axis. */
  lost: boolean;
  /** More of the server's texts, by their numbers. */
  strings: Readonly<Record<number, string>>;
  /** What the engine says of the player, over what every scene has. */
  numbers: Partial<Record<HudName, number>>;
  at: readonly [number, number];
}
export const SCENE: Scene = {
  men: 8,
  friends: 3,
  long: false,
  on: "allies",
  cls: "engineer",
  levels: LEVELS,
  papers: false,
  lives: false,
  early: false,
  over: false,
  lost: false,
  strings: {},
  numbers: {},
  at: [109, 86],
};

/** The match lasts half an hour, and began at 0. */
export const LONG_S = 1800;
const LEFT_S = 1303;
export const WAVES = { allies: 12, axis: 19 } as const;
const WARM_UP_S = 25;
/** How long the match of the end took. */
const PLAYED_S = 1040;
const NEXT_MAP_S = 38;

/** The bits of weapons, as the engine tells them in two words. */
export const bitsOf = (ids: readonly number[]): readonly [low: number, high: number] =>
  ids.reduce<[number, number]>(
    ([low, high], id) => (id < 32 ? [low | (1 << id), high] : [low, high | (1 << (id - 32))]),
    [0, 0],
  );
const HELD: Readonly<Record<ClassName, readonly number[]>> = {
  soldier: [GUNS.thompson],
  medic: [GUNS.thompson, GUNS.syringe, GUNS.medkit],
  engineer: [GUNS.thompson, GUNS.pliers, GUNS.dynamite, GUNS.mine],
  fieldops: [GUNS.thompson, GUNS.ammo, GUNS.binoculars],
  covertops: [GUNS.scoped, GUNS.binoculars, GUNS.satchel, 29],
};

function numbersOf(scene: Scene): HudNumbers {
  const { on, cls, early, over, lives, papers, at } = scene;
  const [low, high] = bitsOf([48, GUNS.colt, GUNS.grenadeAllies, ...HELD[cls]]);
  const left = LEFT_S;
  const base: Partial<Record<HudName, number>> = {
    version: 1,
    time: over ? PLAYED_S * 1000 + (60 - NEXT_MAP_S) * 1000 : (LONG_S - left) * 1000,
    moveType: over ? 5 : on ? 0 : 2,
    team: on ? teamOf(on) : 3,
    class: classNumber(cls),
    health: 84,
    maxHealth: 110,
    xp: over ? 74 : early ? 0 : 47,
    livesLeft: lives ? 2 : -1,
    spawnCount: 3,
    stamina: 620,
    breath: 1000,
    charge: 450,
    chargeCost: 660,
    weapon: GUNS.thompson,
    picked: GUNS.thompson,
    clip: 22,
    clipMax: 30,
    reserve: 60,
    akimboClip: -1,
    weaponsLow: low,
    weaponsHigh: high,
    usableLow: low,
    usableHigh: high,
    chargedLow: low & ~(1 << GUNS.dynamite),
    chargedHigh: high,
    crosshairShown: 1,
    yaw: yawOf(58),
    damageAngle: -1,
    mortarImpactTime: -2,
    targetClient: -1,
    targetEntity: -1,
    gameState: over ? GAME.over : early ? GAME.warmup : GAME.playing,
    roundLeft: early || over ? -1 : left,
    reinfAllies: early || on === "axis" ? -1 : WAVES.allies,
    reinfAxis: early || on === "allies" ? -1 : WAVES.axis,
    warmupAt: early ? (LONG_S - left + WARM_UP_S) * 1000 : 0,
    flagBits: papers ? 3 : 0,
    redFlags: papers ? 1 : 0,
    blueFlags: papers ? 1 : 0,
    ping: 24,
    bank: 3,
    nextClass: classNumber(cls),
    mainWeapon: GUNS.thompson,
    nextWeapon: GUNS.thompson,
    secondWeapon: GUNS.colt,
    nextSecondWeapon: GUNS.colt,
    killer: -1,
    ...unitsAt(at),
    ...scene.numbers,
  };
  return Object.fromEntries(HUD_NAMES.map((name) => [name, base[name] ?? 0])) as HudNumbers;
}

/** Who has picked another class for their next start. */
const NEXT: Readonly<Record<number, ClassName>> = { 3: "medic" };
const digits = (levels: Levels): string => SKILLS.map((skill) => levels[skill]).join("");
/** A player's text as the server writes it. Of an enemy it says less during the match. */
function playerText(man: Man, scene: Scene): string {
  const you = man.client === YOU;
  const own = scene.on === null || man.side === scene.on || scene.over;
  const levels = you
    ? scene.levels
    : { ...NO_LEVELS, battlesense: man.rank, firstaid: man.cls === "medic" ? man.rank : 0 };
  const medals: Record<string, number> = { ...NO_LEVELS };
  // Won in this match: there are none before it.
  if (!scene.early) for (const skill of man.medals) medals[skill]!++;
  const cls = classNumber(you ? scene.cls : man.cls);
  const parts: Record<string, string | number> = {
    n: man.name,
    t: you ? (scene.on ? teamOf(scene.on) : 3) : teamOf(man.side),
    ...(own
      ? {
          c: cls,
          lc: !you && NEXT[man.client] ? classNumber(NEXT[man.client]!) : cls,
          r: scene.early ? 0 : man.rank,
          m: digits(medals as Levels),
          s: digits(levels),
          w: man.weapon,
          lw: man.weapon,
          sw: 7,
          lsw: 7,
        }
      : {}),
  };
  return Object.entries(parts)
    .map(([key, value]) => `\\${key}\\${value}`)
    .join("");
}

const clientBits = (clients: readonly number[]): string =>
  clients
    .reduce((bits, client) => bits | (1n << BigInt(client)), 0n)
    .toString(16)
    .padStart(16, "0");
const fireteam = (id: number, leader: number, closed: boolean, clients: readonly number[]): string =>
  `\\id\\${id}\\l\\${leader}\\p\\${closed ? 1 : 0}\\c\\${clientBits([leader, ...clients])}`;

/** The starting places: the Allies' camp and, while they hold it, the Old City; the Axis' garrison. */
function startTexts({ lost, men }: Scene): string[] {
  const more = men === 16 ? 4 : 0;
  const start = (name: string, at: readonly [number, number], side: Side, players: number) => {
    const { x, y } = unitsAt(at);
    return `\\s\\${name}\\x\\${x}\\y\\${y}\\t\\${teamOf(side)}\\c\\${players}`;
  };
  return [
    start("Allied camp", [17, 91], "allies", lost ? 8 : 2 + more),
    start("Old City", [66, 66], lost ? "axis" : "allies", 6 + more),
    start("Garrison", [222, 74], "axis", 8 + more * 2),
  ];
}

function stringsOf(scene: Scene, all: readonly Man[], mates: readonly number[]): Map<number, string> {
  const texts = new Map<number, string>([
    [CS.rules, `\\timelimit\\${LONG_S / 60}\\sv_maxclients\\64${scene.early ? "\\g_minGameClients\\2" : ""}`],
    [CS.objectives, "\\o\\7\\d\\0\\s\\3"],
    [
      CS.states,
      scene.over
        ? "\\a1\\1\\a2\\1\\a3\\1\\a4\\1\\a5\\1\\a6\\0\\a7\\0\\x1\\2\\x2\\2\\x3\\2\\x4\\2\\x5\\0\\x6\\0\\x7\\0"
        : `\\a1\\${scene.lost ? 2 : 1}\\a2\\0\\a3\\0\\a4\\0\\a5\\0\\a6\\0\\a7\\0\\x1\\${scene.lost ? 1 : 2}\\x2\\0\\x3\\0\\x4\\0\\x5\\0\\x6\\0\\x7\\0`,
    ],
    [CS.axisMain, String(WALL.entity)],
    [CS.alliesMain, String(WALL.entity)],
    // Covert Ops: two of a side. The mortar: one, and somebody has it.
    [CS.limits, "\\c0\\-1\\c1\\-1\\c2\\-1\\c3\\-1\\c4\\2\\w0\\1\\w1\\-1\\w2\\2\\w3\\-1\\w4\\-1\\m\\0"],
  ]);
  SITES.forEach(({ name, at, entity, kind, main, goal }, i) => {
    const { x, y, z } = unitsAt(at);
    texts.set(CS.placeNames + i, `the ${name}`);
    texts.set(
      CS.places + i,
      `\\s\\${FLAGS[kind] | (main ? 16 : 0)}\\e\\${entity}\\x\\${x}\\y\\${y}\\z\\${z}\\o\\${goal ? 1 << (goal - 1) : 0}\\n\\${name}`,
    );
  });
  startTexts(scene).forEach((text, i) => texts.set(CS.starts + i, text));
  for (const man of all) texts.set(CS.players + man.client, playerText(man, scene));
  for (const { client, name } of WATCHING) texts.set(CS.players + client, `\\n\\${name}\\t\\3`);
  if (scene.on === "allies") {
    if (mates.length) texts.set(CS.fireteams, fireteam(0, mates[0]!, scene.friends === 5, [...mates, YOU]));
    else texts.set(CS.fireteams, fireteam(0, 1, false, [2, 3]));
    if (!mates.includes(6)) texts.set(CS.fireteams + 1, fireteam(1, 5, true, [6]));
  }
  for (const [index, text] of Object.entries(scene.strings)) texts.set(Number(index), text);
  return texts;
}

/* ---- Who and what is where ---- */

const STATES: Readonly<Record<number, Partial<Mate>>> = {
  2: { disguised: true },
  3: { state: "wounded", health: null },
  6: { shielded: true },
  7: { shielded: true },
};
function matesOf(scene: Scene, all: readonly Man[], mates: readonly number[]): Mate[] {
  if (!scene.on) return [];
  return all
    .filter(({ client, side }) => client !== YOU && side === scene.on)
    .map((man): Mate => {
      const own = mates.includes(man.client);
      const waits = man.client === 4 && scene.friends !== 5 && scene.numbers.team !== 1;
      return {
        ...unitsAt(man.at),
        client: man.client,
        heading: man.heading,
        health: man.health || null,
        state: waits ? "waits" : "up",
        carries: scene.papers && man.client === 5,
        disguised: false,
        shielded: false,
        weapon: man.weapon,
        spawnPoint: 2,
        team: teamOf(man.side),
        inSight: true,
        placed: true,
        calls: null,
        types: false,
        own,
        picked: false,
        stalls: false,
        ...(scene.early ? {} : STATES[man.client]),
      };
    });
}
const NEAR_M = 48;
function marksOf(scene: Scene): Mark[] {
  if (!scene.on || scene.early || scene.over) return [];
  const [x, y] = scene.at;
  return SITES.flatMap(({ entity, at, kind }, place): Mark[] => {
    const near = Math.hypot(at[0] - x, at[1] - y) <= NEAR_M;
    if (!near || (kind !== "destroy" && kind !== "build" && kind !== "post")) return [];
    // The Allies may build, and what can be blown up is the Axis'.
    const mark = { ...unitsAt(at), entity, place, team: kind === "build" ? 2 : 1, satchel: kind === "post" };
    return [{ ...mark, kind: kind === "build" ? "build" : "blowUp", sign: kind === "build" ? "build" : "destroy" }];
  });
}
/** What the side has spotted: two of the enemy, the far objectives, the cabinets, its mines and one that was found. */
function spottedOf(scene: Scene, all: readonly Man[]): Spotted[] {
  if (scene.over) return [];
  const own = scene.on ?? "allies";
  const seen = (
    kind: SpottedKind,
    at: readonly [number, number],
    data: number,
    more: Partial<Spotted> = {},
  ): Spotted => ({
    ...unitsAt(at),
    team: teamOf(own),
    kind,
    z: null,
    heading: null,
    data,
    cls: null,
    ...more,
  });
  const enemies = scene.on && !scene.early ? all.filter((man) => man.side !== own) : [];
  return [
    ...SITES.flatMap(({ kind, at, entity }, i) =>
      // What waits to be built is told to its own side only.
      kind === "take" || (kind === "build" && own === "axis")
        ? []
        : [kind === "cabinet" ? seen("marker", at, i) : seen(kind, at, entity)],
    ),
    seen("mine", [133, 92], teamOf(own)),
    seen("mine", [101, 66], teamOf(own), { heading: 90 }),
    seen("mine", [158, 92], own === "allies" ? 1 : 2),
    ...enemies
      .filter(({ client }) => client === 8 || client === 9 || (scene.papers && client === 11))
      .map((man) =>
        seen(scene.papers && man.client === 11 ? "carrier" : "player", man.at, man.client, {
          heading: man.heading,
          cls: man.cls,
        }),
      ),
  ];
}

/** The scores as the server sends them, in the match's middle, before it or at its end. */
function scoresOf(scene: Scene, all: readonly Man[]): Match["scores"] {
  const ready = new Set(scene.over ? [1, 5, 8, 9, 10] : [YOU, 1, 5, 8, 10]);
  const carriers = new Set(scene.papers ? [5, 11] : []);
  const row = (client: number, xp: number, ping: number | null, bot: boolean, lives: number | null) => ({
    client,
    xp,
    ping,
    minutes: 8,
    carries: carriers.has(client),
    ready: ready.has(client),
    bot,
    lives,
  });
  return {
    at: 0,
    axis: 0,
    allies: 0,
    list: [
      ...all.map(({ client, now, end, ping, bot, lives }) =>
        row(client, (scene.over ? end : now).xp, ping, bot, scene.lives ? lives : null),
      ),
      ...WATCHING.map(({ client, ping }) => row(client, 0, ping, false, null)),
    ],
  };
}

export function matchOf(wish: Partial<Scene>): Match {
  const scene: Scene = { ...SCENE, ...wish };
  const { all, fireteam: mates } = people(scene);
  const numbers = numbersOf(scene);
  let state = withMap(withHud(initialMatch(), numbers), MAP);
  for (const [index, text] of stringsOf(scene, all, mates)) state = withConfig(state, index, text);
  state = withMarks(state, {
    time: numbers.time,
    mates: matesOf(scene, all, mates),
    marks: marksOf(scene),
    requests: [],
  });
  if (scene.on) state = withLine(state, { is: "start", chosen: 2, place: -1, real: scene.lost ? 0 : 1 });
  // The levels at the map's start: Engineering was one less.
  const began = new Map(state.began);
  if (scene.over) began.set(YOU, { ...scene.levels, engineering: Math.max(0, scene.levels.engineering - 1) });
  return {
    ...state,
    began,
    grenades: 4,
    promotions: [],
    spotted: { at: numbers.time, list: spottedOf(scene, all) },
    scores: scoresOf(scene, all),
  };
}
