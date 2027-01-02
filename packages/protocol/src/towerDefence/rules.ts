// Tower Defence's rules, all in numbers: what the simulator balances, what the server's plugin plays (its td_rules.inc is
// written from here by tools/td-maps) and what the page shows. Money and experience follow a creature's bounty, shared by
// the damage each player and their turrets did to it, so they don't grow with its health.

export type TurretKind = "gun" | "cannon" | "frost" | "coil" | "rail" | "flamer";
export type TurretRules = {
  name: string;
  cost: number;
  /** Damage of a shot, seconds between shots, and how far it reaches, in units. */
  damage: number;
  every: number;
  range: number;
  /** How far from where it lands a shot still hurts; 0 for only its target. */
  splash: number;
  /** How much it slows what it hits, from 0 to 1, and for how long. */
  slow: number;
  slowFor: number;
  health: number;
  /** To how many more creatures a shot jumps, each at most `jump` units from the one before. */
  jumps: number;
  jump: number;
  /** Half the width of a shot that goes on through everyone in its line, as far as it reaches; 0 for one that stops. */
  pierce: number;
  /** Half the angle, in degrees, in which a shot hits all it reaches; 0 for only its target. */
  cone: number;
  /** Damage a second of the fire it sets, and how long that burns on. */
  burn: number;
  burnFor: number;
};
/** A shot that hits one creature, or those around it. */
const PLAIN = { jumps: 0, jump: 0, pierce: 0, cone: 0, burn: 0, burnFor: 0 } as const;

export const TURRETS: Record<TurretKind, TurretRules> = {
  gun: {
    name: "Gun",
    cost: 300,
    damage: 14,
    every: 0.25,
    range: 420,
    splash: 0,
    slow: 0,
    slowFor: 0,
    health: 400,
    ...PLAIN,
  },
  cannon: {
    name: "Cannon",
    cost: 500,
    damage: 75,
    every: 1.5,
    range: 520,
    splash: 120,
    slow: 0,
    slowFor: 0,
    health: 500,
    ...PLAIN,
  },
  frost: {
    name: "Frost",
    cost: 400,
    damage: 6,
    every: 0.75,
    range: 340,
    splash: 0,
    slow: 0.35,
    slowFor: 1.5,
    health: 400,
    ...PLAIN,
  },
  // Lightning, for packs: it jumps from one to the next.
  coil: {
    name: "Coil",
    cost: 600,
    damage: 62,
    every: 1,
    range: 420,
    splash: 0,
    slow: 0,
    slowFor: 0,
    health: 400,
    ...PLAIN,
    jumps: 3,
    jump: 170,
  },
  // One heavy shot down a whole street.
  rail: {
    name: "Rail gun",
    cost: 650,
    damage: 108,
    every: 3,
    range: 740,
    splash: 0,
    slow: 0,
    slowFor: 0,
    health: 400,
    ...PLAIN,
    pierce: 30,
  },
  // Fire on all that is near, which burns on.
  flamer: {
    name: "Flamethrower",
    cost: 450,
    damage: 9,
    every: 0.25,
    range: 380,
    splash: 0,
    slow: 0,
    slowFor: 0,
    health: 500,
    ...PLAIN,
    cone: 35,
    burn: 20,
    burnFor: 4,
  },
};
export const TURRET_KINDS = Object.keys(TURRETS) as TurretKind[];

export const UPGRADES = {
  levels: 10,
  /** Each level's damage, health and price, as times the one before. */
  damage: 1.5,
  health: 1.5,
  cost: 1.42,
  /** Each level's reach, as units more. */
  range: 12,
  /** From this level a turret stands on a rampart: too high to leap, with a ladder up, and a top to run along. */
  rampart: 3,
  /** What selling gives back of all that was paid. */
  refund: 0.7,
} as const;

export const turretDamage = (kind: TurretKind, level: number) => TURRETS[kind].damage * UPGRADES.damage ** (level - 1);
export const turretHealth = (kind: TurretKind, level: number) => TURRETS[kind].health * UPGRADES.health ** (level - 1);
export const turretRange = (kind: TurretKind, level: number) => TURRETS[kind].range + UPGRADES.range * (level - 1);
/** What level `level` costs: the turret itself at 1, the upgrade to it after that. Rounded to what a buy menu shows. */
export const turretCost = (kind: TurretKind, level: number) =>
  Math.round((TURRETS[kind].cost * UPGRADES.cost ** (level - 1)) / 50) * 50;

export type CreatureKind =
  | "chicken"
  | "headcrab"
  | "houndeye"
  | "zombie"
  | "bullsquid"
  | "garg"
  | "terrorist"
  | "grunt"
  | "vortigaunt"
  | "assassin"
  | "alienGrunt"
  | "gman"
  | "snark"
  | "chumtoad"
  | "stukabat"
  | "hostage"
  | "scientist"
  | "barney"
  | "worker"
  | "counter"
  | "vip"
  | "floater"
  | "forklift"
  | "gonarch"
  | "skeleton"
  | "heavy"
  | "ghoul"
  | "controller"
  | "beast"
  | "robot"
  | "ichthyosaur"
  | "kingpin"
  | "loader"
  | "apache";
export type CreatureRules = {
  name: string;
  health: number;
  /** Units a second. */
  speed: number;
  /** How many squares it takes each way: the gap it needs. */
  size: 1 | 2;
  /** The money, and the experience, killing it is worth. */
  bounty: number;
  /** The lives it takes when it gets through. */
  lives: number;
  /** Damage a second to a turret in its way, and to a player it runs into. */
  bite: number;
  /** Damage a second to the nearest turret, or else player, it sees within `reach` units as it walks; 0 for those without a gun. */
  shot: number;
  reach: number;
  /** 1 for those who fly: over every turret, straight along the way, whatever maze stands on it. */
  flies: 0 | 1;
};

/** Most creatures walk, and have nothing to shoot with. */
const WALKS = { shot: 0, reach: 0, flies: 0 } as const;
const FLIES = { ...WALKS, flies: 1 } as const;

export const CREATURES: Record<CreatureKind, CreatureRules> = {
  chicken: { name: "Chicken", health: 90, speed: 130, size: 1, bounty: 40, lives: 1, bite: 20, ...WALKS },
  headcrab: { name: "Headcrab", health: 120, speed: 155, size: 1, bounty: 45, lives: 1, bite: 30, ...WALKS },
  houndeye: { name: "Houndeye", health: 210, speed: 170, size: 1, bounty: 60, lives: 1, bite: 40, ...WALKS },
  zombie: { name: "Zombie", health: 420, speed: 105, size: 1, bounty: 90, lives: 2, bite: 80, ...WALKS },
  bullsquid: {
    name: "Bullsquid",
    health: 650,
    speed: 120,
    size: 2,
    bounty: 130,
    lives: 2,
    bite: 100,
    ...WALKS,
  },
  garg: { name: "Gargantua", health: 2800, speed: 100, size: 2, bounty: 700, lives: 10, bite: 250, ...WALKS },
  terrorist: { name: "Terrorist", health: 190, speed: 195, size: 1, bounty: 60, lives: 1, bite: 40, ...WALKS },
  grunt: {
    name: "Grunt",
    health: 340,
    speed: 150,
    size: 1,
    bounty: 95,
    lives: 2,
    bite: 50,
    ...WALKS,
    shot: 7,
    reach: 320,
  },
  vortigaunt: {
    name: "Vortigaunt",
    health: 460,
    speed: 120,
    size: 1,
    bounty: 110,
    lives: 2,
    bite: 60,
    ...WALKS,
    shot: 10,
    reach: 400,
  },
  assassin: { name: "Assassin", health: 240, speed: 220, size: 1, bounty: 80, lives: 1, bite: 60, ...WALKS },
  alienGrunt: {
    name: "Alien grunt",
    health: 950,
    speed: 120,
    size: 2,
    bounty: 190,
    lives: 3,
    bite: 140,
    ...WALKS,
  },
  // He never hurries, and what is in his case is worth a lot.
  gman: { name: "G-Man", health: 900, speed: 110, size: 1, bounty: 300, lives: 3, bite: 90, ...WALKS },
  snark: { name: "Snark", health: 60, speed: 205, size: 1, bounty: 25, lives: 1, bite: 25, ...WALKS },
  chumtoad: { name: "Chumtoad", health: 140, speed: 140, size: 1, bounty: 45, lives: 1, bite: 25, ...WALKS },
  stukabat: { name: "Stukabat", health: 140, speed: 135, size: 1, bounty: 60, lives: 1, bite: 20, ...FLIES },
  hostage: { name: "Hostage", health: 180, speed: 185, size: 1, bounty: 55, lives: 1, bite: 20, ...WALKS },
  scientist: { name: "Scientist", health: 160, speed: 190, size: 1, bounty: 55, lives: 1, bite: 20, ...WALKS },
  barney: {
    name: "Barney",
    health: 330,
    speed: 160,
    size: 1,
    bounty: 95,
    lives: 2,
    bite: 45,
    ...WALKS,
    shot: 6,
    reach: 300,
  },
  worker: { name: "Worker", health: 260, speed: 140, size: 1, bounty: 70, lives: 1, bite: 50, ...WALKS },
  counter: {
    name: "Counter-terrorist",
    health: 230,
    speed: 185,
    size: 1,
    bounty: 80,
    lives: 1,
    bite: 45,
    ...WALKS,
    shot: 6,
    reach: 320,
  },
  vip: { name: "VIP", health: 420, speed: 175, size: 1, bounty: 200, lives: 2, bite: 40, ...WALKS },
  floater: { name: "Floater", health: 250, speed: 95, size: 1, bounty: 85, lives: 1, bite: 20, ...FLIES },
  forklift: { name: "Forklift", health: 700, speed: 165, size: 2, bounty: 170, lives: 3, bite: 160, ...WALKS },
  gonarch: { name: "Gonarch", health: 3000, speed: 95, size: 2, bounty: 750, lives: 10, bite: 260, ...WALKS },
  skeleton: { name: "Skeleton", health: 210, speed: 190, size: 1, bounty: 65, lives: 1, bite: 50, ...WALKS },
  heavy: {
    name: "Heavy gunner",
    health: 800,
    speed: 90,
    size: 1,
    bounty: 200,
    lives: 3,
    bite: 70,
    ...WALKS,
    shot: 18,
    reach: 420,
  },
  ghoul: { name: "Ghoul", health: 380, speed: 130, size: 1, bounty: 95, lives: 2, bite: 90, ...WALKS },
  controller: {
    name: "Alien controller",
    health: 280,
    speed: 115,
    size: 1,
    bounty: 110,
    lives: 2,
    bite: 20,
    ...FLIES,
    shot: 8,
    reach: 380,
  },
  beast: { name: "Beast", health: 850, speed: 130, size: 2, bounty: 180, lives: 2, bite: 130, ...WALKS },
  robot: { name: "Robot", health: 620, speed: 115, size: 1, bounty: 150, lives: 2, bite: 120, ...WALKS },
  ichthyosaur: { name: "Ichthyosaur", health: 560, speed: 150, size: 1, bounty: 180, lives: 3, bite: 20, ...FLIES },
  kingpin: { name: "Kingpin", health: 1300, speed: 95, size: 2, bounty: 300, lives: 3, bite: 180, ...WALKS },
  loader: { name: "Loader", health: 3300, speed: 90, size: 2, bounty: 850, lives: 10, bite: 300, ...WALKS },
  apache: {
    name: "Apache",
    health: 1300,
    speed: 120,
    size: 1,
    bounty: 400,
    lives: 3,
    bite: 20,
    ...FLIES,
    shot: 14,
    reach: 420,
  },
};
export const CREATURE_KINDS = Object.keys(CREATURES) as CreatureKind[];

/** What makes a creature super. Faint ones are hard to see, shining ones are armoured, leaping ones jump low turrets. */
export const POWERS = { faint: 1, shine: 2, leap: 4 } as const;
export const SHINE_HEALTH = 1.6;
/** Super creatures are worth this much more. */
export const SUPER_BOUNTY = 1.5;

export const MATCH = {
  waves: 100,
  lives: 20,
  money: 1000,
  /** Seconds to build: before the first wave, and before each later one. All players being ready ends it early. */
  firstBuild: 60,
  build: 20,
  /** Seconds between one creature and the next. */
  gap: 1.1,
  /**
   * Each wave's health, as times the first's: (1 + step × waves so far) to this power. Not times the wave before: money
   * doesn't grow that way, so every team, however good, would meet its end at the same wave.
   */
  step: 0.05,
  power: 2.05,
  /** Each wave's speed, as a part more of the first's, and the most it gets to. */
  quicker: 0.006,
  quickest: 1.5,
  /** Turrets' and creatures' numbers are for one player. Each more adds this much health and bounty. */
  perPlayer: 0.8,
  /** What every player gets for a cleared wave, and what each wave adds to it. */
  clear: 150,
  clearGrowth: 10,
  /** A turret is up to three of the game's entities: its base, its gun and its ladder. */
  maxTurrets: 96,
} as const;

/**
 * What a map plays by that differs from the others: how many of TURRET_KINDS can be built there, the money everyone starts
 * with, creatures' health and bounty as times the usual, and the most players. The plugin sends the page its number.
 */
export type RuleSet = { turrets: number; money: number; health: number; bounty: number; players: number };
export const RULE_SETS = {
  usual: { turrets: 6, money: MATCH.money, health: 1, bounty: 1, players: 16 },
  // Turrets in fixed places: nobody can make the way longer, and money has nowhere to go but up. With these numbers teams get
  // about as far as on the other maps (npm run td-balance -- --map td_xen).
  places: { turrets: 6, money: 2000, health: 0.76, bounty: 1, players: 8 },
} satisfies Record<string, RuleSet>;
export type RuleSetName = keyof typeof RULE_SETS;
export const RULE_SET_NAMES = Object.keys(RULE_SETS) as RuleSetName[];
/** The maps that don't play by the usual ones. */
export const MAP_RULES: Readonly<Record<string, RuleSetName>> = { td_xen: "places" };
export const rulesOf = (map: string): RuleSet => RULE_SETS[MAP_RULES[map] ?? "usual"];

/** Players' levels: what each needs, and what it gives. */
export const LEVELS = {
  most: 40,
  /** Level n needs this much experience more than level n-1, times n. */
  need: 90,
  damage: 0.12,
  speed: 0.008,
  health: 5,
} as const;

/** The experience a level needs in all; 0 for level 1. */
export const experienceFor = (level: number) => (LEVELS.need * level * (level - 1)) / 2;
export function levelFor(experience: number): number {
  let level = 1;
  while (level < LEVELS.most && experience >= experienceFor(level + 1)) level++;
  return level;
}

/** Creatures of one kind in a wave. */
export type Group = { kind: CreatureKind; count: number; powers: number; health: number; speed: number };
export type Wave = {
  groups: readonly Group[];
  /** How many step out of the portal at once. */
  together: number;
  /** Which group each creature is of, in the order they come: the groups mixed evenly. */
  order: readonly number[];
};

type Part = { kind: CreatureKind; count: number; super?: true };
type Turn = {
  together: number;
  parts: readonly Part[];
  /** The groups come one after the other instead of mixed. */
  inTurn?: true;
};
/**
 * Thirty waves that come again and again, harder each time: one by one, in packs, and mixed. Ten are animals, then ten bring
 * people, and ten bring what is left of both worlds. Each ten end with a boss of their own, and have some that fly.
 */
const ROUND: readonly Turn[] = [
  {
    together: 1,
    parts: [{ kind: "chicken", count: 8 }],
  },
  {
    together: 2,
    parts: [
      { kind: "headcrab", count: 5 },
      { kind: "chicken", count: 3 },
    ],
  },
  {
    together: 4,
    parts: [{ kind: "chicken", count: 8, super: true }],
  },
  {
    together: 1,
    parts: [{ kind: "houndeye", count: 7 }],
  },
  {
    together: 3,
    parts: [
      { kind: "zombie", count: 4 },
      { kind: "headcrab", count: 5 },
    ],
  },
  {
    together: 4,
    parts: [{ kind: "snark", count: 12 }],
  },
  {
    together: 2,
    parts: [
      { kind: "bullsquid", count: 3 },
      { kind: "houndeye", count: 3 },
    ],
  },
  {
    together: 3,
    parts: [{ kind: "chumtoad", count: 8, super: true }],
  },
  {
    together: 2,
    parts: [
      { kind: "stukabat", count: 6 },
      { kind: "zombie", count: 2 },
    ],
  },
  {
    together: 1,
    parts: [
      { kind: "garg", count: 1 },
      { kind: "zombie", count: 2 },
    ],
  },
  {
    together: 2,
    parts: [{ kind: "hostage", count: 8 }],
  },
  {
    together: 3,
    parts: [
      { kind: "scientist", count: 6 },
      { kind: "barney", count: 3 },
    ],
  },
  {
    together: 3,
    parts: [{ kind: "terrorist", count: 6, super: true }],
  },
  {
    together: 1,
    parts: [
      { kind: "vortigaunt", count: 4 },
      { kind: "gman", count: 1 },
    ],
  },
  {
    together: 4,
    parts: [
      { kind: "grunt", count: 4 },
      { kind: "worker", count: 4 },
    ],
  },
  {
    together: 1,
    parts: [{ kind: "assassin", count: 7, super: true }],
  },
  {
    together: 3,
    parts: [
      { kind: "counter", count: 6 },
      { kind: "vip", count: 1 },
    ],
  },
  {
    together: 3,
    parts: [
      { kind: "floater", count: 5 },
      { kind: "houndeye", count: 4 },
    ],
  },
  {
    together: 2,
    parts: [
      { kind: "forklift", count: 2 },
      { kind: "worker", count: 4 },
    ],
  },
  {
    together: 1,
    parts: [
      { kind: "gonarch", count: 1 },
      { kind: "headcrab", count: 6 },
    ],
  },
  {
    together: 3,
    parts: [{ kind: "skeleton", count: 9 }],
  },
  {
    together: 2,
    parts: [
      { kind: "grunt", count: 4 },
      { kind: "heavy", count: 2 },
    ],
  },
  {
    together: 2,
    parts: [{ kind: "ghoul", count: 7, super: true }],
  },
  {
    together: 1,
    parts: [
      { kind: "controller", count: 5 },
      { kind: "vortigaunt", count: 2 },
    ],
  },
  {
    together: 1,
    parts: [
      { kind: "beast", count: 3 },
      { kind: "bullsquid", count: 2 },
    ],
  },
  {
    together: 4,
    parts: [
      { kind: "terrorist", count: 5 },
      { kind: "counter", count: 5 },
    ],
  },
  {
    together: 2,
    parts: [
      { kind: "alienGrunt", count: 2 },
      { kind: "grunt", count: 4 },
    ],
  },
  {
    together: 2,
    parts: [
      { kind: "robot", count: 4 },
      { kind: "ichthyosaur", count: 2 },
    ],
  },
  {
    together: 3,
    parts: [
      { kind: "kingpin", count: 1 },
      { kind: "skeleton", count: 6, super: true },
    ],
  },
  {
    together: 1,
    parts: [
      { kind: "loader", count: 1 },
      { kind: "apache", count: 1 },
      { kind: "heavy", count: 2 },
    ],
  },
];
/** The last wave of all: the bosses side by side, and the soldiers behind them. */
const LAST: Turn = {
  together: 2,
  inTurn: true,
  parts: [
    { kind: "garg", count: 2 },
    { kind: "gonarch", count: 1 },
    { kind: "loader", count: 1 },
    { kind: "apache", count: 1 },
    { kind: "alienGrunt", count: 2 },
    { kind: "heavy", count: 2 },
    { kind: "grunt", count: 3 },
    { kind: "counter", count: 3 },
    { kind: "gman", count: 1 },
  ],
};
/** How many waves there are before they come again. The last of all comes only once. */
export const ROUND_WAVES = ROUND.length;

/** The groups' creatures in one line: whichever group is furthest behind its share comes next, the first one first. */
function mixed(counts: readonly number[]): number[] {
  const all = counts.reduce((sum, count) => sum + count, 0);
  const sent = counts.map(() => 0);
  return Array.from({ length: all }, (_, i) => {
    const behind = counts.map((count, group) => (count * (i + 1)) / all - sent[group]!);
    const next = behind.indexOf(Math.max(...behind));
    sent[next]!++;
    return next;
  });
}

/** A super wave's powers: one at first, two from wave 31, all three from wave 71. */
function powersOf(wave: number): number {
  const { faint, shine, leap } = POWERS;
  const turn = Math.floor(wave / 3) % 3;
  if (wave > 70) return faint | shine | leap;
  if (wave > 30) return [shine | leap, faint | leap, faint | shine][turn] ?? shine;
  return [shine, leap, faint][turn] ?? shine;
}

/** How many times the first wave's health, and bite, a wave has. */
export const growth = (wave: number) => (1 + MATCH.step * (wave - 1)) ** MATCH.power;

/** Seconds from a pack of these to the next. Big ones need room to step out. */
export const gapAfter = (kinds: readonly CreatureKind[]) =>
  MATCH.gap * kinds.reduce((sum, kind) => sum + CREATURES[kind].size, 0);

/** A wave, from 1, with its creatures' health for this many players. */
export function waveOf(wave: number, players: number): Wave {
  const turn = wave === MATCH.waves ? LAST : ROUND[(wave - 1) % ROUND.length]!;
  const { together, parts } = turn;
  const groups = parts.map(({ kind, count, super: isSuper }): Group => {
    const powers = isSuper ? powersOf(wave) : 0;
    const base = CREATURES[kind];
    const armour = powers & POWERS.shine ? SHINE_HEALTH : 1;
    return {
      kind,
      count,
      powers,
      health: base.health * armour * growth(wave) * crowd(players),
      speed: base.speed * Math.min(MATCH.quickest, 1 + MATCH.quicker * (wave - 1)),
    };
  });
  const counts = parts.map(({ count }) => count);
  return { groups, together, order: turn.inTurn ? counts.flatMap((count, i) => Array(count).fill(i)) : mixed(counts) };
}

/** A creature that takes this many lives is a boss, and its wave a boss's. */
export const BOSS_LIVES = 10;
export const isBossWave = (wave: number): boolean =>
  waveOf(wave, 1).groups.some(({ kind }) => CREATURES[kind].lives >= BOSS_LIVES);

/** What selling a turret of this level gives back: a part of all that was paid for it. */
export const turretRefund = (kind: TurretKind, level: number): number => {
  const paid = Array.from({ length: level }, (_, i) => turretCost(kind, i + 1)).reduce((sum, cost) => sum + cost, 0);
  return Math.round(paid * UPGRADES.refund);
};

/** How much more health, and bounty to share, there is for this many players. */
export const crowd = (players: number) => 1 + MATCH.perPlayer * (Math.max(1, players) - 1);
export const bountyOf = ({ kind, powers }: Pick<Group, "kind" | "powers">, players: number) =>
  CREATURES[kind].bounty * (powers ? SUPER_BOUNTY : 1) * crowd(players);
