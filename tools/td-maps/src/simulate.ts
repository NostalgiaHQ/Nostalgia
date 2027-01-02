// Plays a whole match without the game: the same creatures, turrets, paths and money, a fifth of a second at a time, with
// players who build and shoot as well as `Skill` says. Thousands of these balance the rules. Shots always land, so it
// tells how waves compare and which change helps; the real game tells how hard it feels.
import {
  bountyOf,
  BREAK,
  CELL,
  type Cell,
  cellsOf,
  centreOf,
  corner,
  crateAfter,
  CREATURES,
  type Field,
  fieldOf,
  gapAfter,
  type Group,
  growth,
  HIGH,
  isBuildable,
  isOpen,
  levelFor,
  LEVELS,
  LOW,
  MATCH,
  nextStep,
  NO_WAY,
  NOTHING,
  type Plan,
  POWERS,
  prizeOf,
  puddleCells,
  PUDDLES,
  puddlesOf,
  ROOFED,
  route,
  rulesOf,
  struck,
  toll,
  TURRET_KINDS,
  turretCost,
  turretDamage,
  turretHealth,
  type TurretKind,
  turretRange,
  TURRETS,
  UPGRADES,
  type Walker,
  waveOf,
} from "@nostalgia/protocol/towerDefence";

export type Skill = {
  name: string;
  /** Damage a second each player deals while a creature is in sight, before their level's bonus. */
  shooting: number;
  /** Turrets looked at before each purchase: more finds better spots. */
  care: number;
  /** Whether they build walls of turrets that make the way longer. */
  mazes: boolean;
  /** How often they buy something other than the best they looked at. */
  mistakes: number;
};
export const SKILLS = {
  beginners: { name: "beginners", shooting: 25, care: 3, mazes: false, mistakes: 0.7 },
  regulars: { name: "regulars", shooting: 55, care: 10, mazes: false, mistakes: 0.3 },
  experts: { name: "experts", shooting: 90, care: 24, mazes: true, mistakes: 0 },
} satisfies Record<string, Skill>;

const TICK = 0.2;
/** How much better whoever opens a crate shoots from then on, by what was in it, and what its grenades do to those they hit. */
const BETTER = { rifle: 1.25, grenades: 1, machineGun: 1.6 } as const;
const GRENADES = { damage: 200, hits: 3 } as const;
/** How often a crate is opened at all. */
const FETCHED = 0.85;
/** How far players see to shoot, and how often they are in place to. */
const SIGHT = 900;

type Turret = { kind: TurretKind; level: number; at: number; x: number; y: number; health: number; ready: number };
type Creature = {
  group: Group;
  walker: Walker;
  bounty: number;
  health: number;
  x: number;
  y: number;
  at: number;
  to: number;
  slowUntil: number;
  slow: number;
  burnUntil: number;
  /** Damage a second of the fire it is in. */
  burn: number;
};
export type Match = {
  /** The last wave cleared. */
  wave: number;
  won: boolean;
  minutes: number;
  /** Lives lost in each wave, from the first. */
  lost: number[];
  turrets: number;
  level: number;
  broken: number;
  /** The damage each kind of turret did, fire included. */
  dealt: Record<TurretKind, number>;
};

/** A small, fast, seeded source of chance (mulberry32), so every match can be played again. */
export function chance(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function simulate(
  plan: Plan,
  players: number,
  skill: Skill,
  seed: number,
  puddles: number = PUDDLES.usual,
): Match {
  const random = chance(seed);
  const { cols } = plan;
  const rules = rulesOf(plan.name);
  const kinds = TURRET_KINDS.slice(0, rules.turrets);
  const standing = new Uint8Array(cols * plan.rows);
  const turrets = new Map<number, Turret>();
  const cellOf = (at: number): Cell => [at % cols, Math.floor(at / cols)];
  const index = ([col, row]: Cell) => row * cols + col;
  const wet = new Set(puddlesOf(plan, puddles, random).flatMap(puddleCells).map(index));
  const buildable = plan.lines.flatMap((line, row) =>
    [...line].flatMap((_, col) =>
      isBuildable(plan, [col, row]) && !wet.has(index([col, row])) ? [index([col, row])] : [],
    ),
  );
  const starts = cellsOf(plan, "S").map(index);
  const small: Walker = { size: 1, leaps: false };
  const big: Walker = { size: 2, leaps: false };
  const leaper: Walker = { size: 1, leaps: true };
  const bigLeaper: Walker = { size: 2, leaps: true };
  const flyer: Walker = { size: 1, leaps: false, flies: true };
  let fields = new Map<Walker, Field>();
  const field = (walker: Walker) => {
    const known = fields.get(walker);
    if (known) return known;
    const made = fieldOf(plan, standing, walker);
    fields.set(walker, made);
    return made;
  };

  // Walls stop shots, as in the game. Which squares see each other never changes, so each pair is worked out once.
  const sights = new Map<number, boolean>();
  const sees = (from: number, x: number, y: number) => {
    const [left, top] = corner(plan);
    const to = Math.floor((top - y) / CELL) * cols + Math.floor((x - left) / CELL);
    const pair = from * cols * plan.rows + to;
    const known = sights.get(pair);
    if (known !== undefined) return known;
    const [a, b] = [centreOf(plan, cellOf(from)), centreOf(plan, cellOf(to))];
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 16);
    let clear = true;
    for (let i = 1; i < steps && clear; i++) {
      const [px, py] = [a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps];
      clear = isOpen(plan, [Math.floor((px - left) / CELL), Math.floor((top - py) / CELL)]);
    }
    sights.set(pair, clear);
    return clear;
  };

  let money = rules.money * players;
  let lives = MATCH.lives as number;
  let experience = 0;
  let clock = 0;
  let broken = 0;
  const lost: number[] = [];
  const guns = Array.from({ length: players }, () => 1);
  let grenades = 0;
  const dealt = Object.fromEntries(TURRET_KINDS.map((kind) => [kind, 0])) as Record<TurretKind, number>;

  const stand = (turret: Turret) => {
    standing[turret.at] = turret.level >= UPGRADES.rampart ? HIGH : LOW;
    fields = new Map();
  };
  const fall = ({ at }: Turret) => {
    turrets.delete(at);
    standing[at] = NOTHING;
    fields = new Map();
    broken++;
  };
  const walkers = (bigToo: boolean) => (bigToo ? [small, big] : [small]);
  /** How far it is for creatures of both sizes, or NO_WAY once either is walled off. */
  const wayLength = () =>
    walkers(true).reduce((sum, walker) => {
      const far = Math.min(...starts.map((at) => field(walker)[at] ?? NO_WAY));
      return far >= BREAK ? NO_WAY : Math.min(NO_WAY, sum + far);
    }, 0);

  /** Spends the money well: looks at a few turrets and upgrades, and buys the most damage done along the way for it. */
  function shop(): void {
    for (let bought = 0; bought < 60; bought++) {
      const way = route(plan, standing, small, field(small), starts[Math.floor(starts.length / 2)]!).squares;
      const points = way.map((at) => centreOf(plan, cellOf(at)));
      const covered = (at: number, x: number, y: number, range: number) =>
        points.reduce((sum, [px, py]) => sum + (Math.hypot(px - x, py - y) <= range && sees(at, px, py) ? 1 : 0), 0);
      const length = wayLength();
      const worth = (kind: TurretKind, level: number, at: number, x: number, y: number) => {
        const { every, splash, slow, jumps, pierce, cone, burn } = TURRETS[kind];
        const grown = UPGRADES.damage ** (level - 1);
        // How many a shot hits, as a guess before the wave comes.
        const many = splash ? 1.9 : jumps ? 2.2 : pierce ? 2.4 : cone ? 2 : 1;
        const shots = (turretDamage(kind, level) / every + burn * grown) * many;
        return (shots + (slow ? 30 * grown : 0)) * covered(at, x, y, turretRange(kind, level));
      };
      let best: { value: number; cost: number; buy: () => void } | undefined;
      const mistaken = random() < skill.mistakes;
      const offer = (worthIt: number, cost: number, buy: () => void) => {
        const value = mistaken ? random() * cost : worthIt;
        if (!best || value / cost > best.value / best.cost) best = { value, cost, buy };
      };
      for (const turret of turrets.values()) {
        if (turret.level >= UPGRADES.levels) continue;
        const { kind, level, at, x, y } = turret;
        offer(worth(kind, level + 1, at, x, y) - worth(kind, level, at, x, y), turretCost(kind, level + 1), () => {
          turret.level++;
          turret.health = turretHealth(kind, turret.level);
          stand(turret);
        });
      }
      if (turrets.size < MATCH.maxTurrets)
        for (let look = 0; look < skill.care; look++) {
          const at = buildable[Math.floor(random() * buildable.length)]!;
          if (standing[at] !== NOTHING) continue;
          standing[at] = LOW;
          fields = new Map();
          const after = wayLength();
          standing[at] = NOTHING;
          fields = new Map();
          if (after === NO_WAY) continue;
          const kind = kinds[Math.floor(random() ** (kinds.length > 3 ? 1 : 1.5) * kinds.length)] ?? "gun";
          const [x, y] = centreOf(plan, cellOf(at));
          const longer = skill.mazes ? 1 + (3 * (after - length)) / length : 1;
          offer(worth(kind, 1, at, x, y) * longer, turretCost(kind, 1), () => {
            const turret = { kind, level: 1, at, x, y, health: turretHealth(kind, 1), ready: 0 };
            turrets.set(at, turret);
            stand(turret);
          });
        }
      const choice = best as { cost: number; buy: () => void } | undefined;
      if (!choice || choice.cost > money) return;
      money -= choice.cost;
      choice.buy();
    }
  }

  for (let number = 1; number <= MATCH.waves; number++) {
    clock += number === 1 ? MATCH.firstBuild : MATCH.build;
    shop();
    const wave = waveOf(number, players);
    const walkerOf = ({ kind, powers }: Group) =>
      CREATURES[kind].flies
        ? flyer
        : CREATURES[kind].size === 2
          ? powers & POWERS.leap
            ? bigLeaper
            : big
          : powers & POWERS.leap
            ? leaper
            : small;
    const place = (at: number, { size }: Walker): readonly [number, number] => {
      const [x, y] = centreOf(plan, cellOf(at));
      const shift = ((size - 1) * CELL) / 2;
      return [x + shift, y - shift];
    };
    const herd: Creature[] = [];
    let coming = 0;
    let next = 0;
    let missed = 0;
    for (let now = 0; (coming < wave.order.length || herd.length) && lives > 0 && now < 600; now += TICK) {
      clock += TICK;
      if (coming < wave.order.length && now >= next) {
        const pack = wave.order.slice(coming, coming + wave.together).map((group) => wave.groups[group]!);
        for (const group of pack) {
          const walker = walkerOf(group);
          const open = starts.filter((at) => toll(plan, standing, walker, cellOf(at)) !== NO_WAY);
          const at = open[Math.floor(random() * open.length)]!;
          const [x, y] = place(at, walker);
          const bounty = bountyOf(group, players) * rules.bounty;
          const health = group.health * rules.health;
          herd.push({ group, walker, bounty, health, x, y, at, to: at, slowUntil: 0, slow: 0, burnUntil: 0, burn: 0 });
        }
        coming += pack.length;
        next += gapAfter(pack.map(({ kind }) => kind));
      }
      const left = (creature: Creature) => field(creature.walker)[creature.at] ?? 0;
      herd.sort((a, b) => left(a) - left(b));
      const hurt = (creature: Creature, damage: number, by?: TurretKind) => {
        if (creature.health <= 0) return;
        if (by) dealt[by] += Math.min(damage, creature.health);
        creature.health -= damage;
        if (creature.health > 0) return;
        money += creature.bounty;
        experience += creature.bounty / players;
      };
      for (const turret of turrets.values()) {
        if (now < turret.ready) continue;
        const { every, slow, slowFor, burn, burnFor } = TURRETS[turret.kind];
        const range = turretRange(turret.kind, turret.level);
        const target = herd.find(
          (c) => c.health > 0 && Math.hypot(c.x - turret.x, c.y - turret.y) <= range && sees(turret.at, c.x, c.y),
        );
        if (!target) continue;
        turret.ready = now + every;
        // Guns fire more than once in a tick.
        const damage = turretDamage(turret.kind, turret.level) * Math.max(1, TICK / every);
        const inSight = herd.filter((c) => c.health > 0 && (c === target || sees(turret.at, c.x, c.y)));
        for (const creature of struck(turret.kind, turret, target, inSight, range)) {
          hurt(creature, damage, turret.kind);
          if (burn) {
            creature.burn = Math.max(
              now < creature.burnUntil ? creature.burn : 0,
              burn * UPGRADES.damage ** (turret.level - 1),
            );
            creature.burnUntil = now + burnFor;
          }
          if (slow) [creature.slow, creature.slowUntil] = [slow, now + slowFor];
        }
      }
      for (const creature of herd) if (now < creature.burnUntil) hurt(creature, creature.burn * TICK, "flamer");
      const power = skill.shooting * (1 + LEVELS.damage * (levelFor(experience) - 1)) * TICK;
      for (let player = 0; player < players; player++) {
        const target = herd.find((c) => c.health > 0);
        const seen = target && random() < SIGHT / 1500 ? target : undefined;
        if (seen) hurt(seen, power * guns[player]!);
      }
      if (grenades && herd.length >= GRENADES.hits) {
        for (const creature of herd.slice(0, GRENADES.hits)) hurt(creature, GRENADES.damage);
        grenades--;
      }
      for (const creature of herd) {
        if (creature.health <= 0) continue;
        const { walker, group } = creature;
        const beast = CREATURES[group.kind];
        const way = field(walker);
        if (way[creature.at] === 0) {
          lives -= beast.lives;
          missed += beast.lives;
          creature.health = -1;
          continue;
        }
        // Those with guns shoot as they walk, at the nearest turret they see.
        if (beast.shot) {
          let [mark, near] = [undefined as Turret | undefined, beast.reach as number];
          for (const turret of turrets.values()) {
            const far = Math.hypot(turret.x - creature.x, turret.y - creature.y);
            if (far <= near && sees(turret.at, creature.x, creature.y)) [mark, near] = [turret, far];
          }
          if (mark) mark.health -= beast.shot * growth(number) * TICK;
          if (mark && mark.health <= 0) fall(mark);
        }
        if (creature.to === creature.at) creature.to = nextStep(plan, standing, walker, way, creature.at);
        const blocker = [0, 1, cols, cols + 1]
          .slice(0, beast.flies ? 0 : beast.size === 2 ? 4 : 1)
          .map((offset) => turrets.get(creature.to + offset))
          .find((turret) => turret && !(walker.leaps && turret.level < UPGRADES.rampart));
        if (blocker) {
          blocker.health -= beast.bite * growth(number) * TICK;
          if (blocker.health > 0) continue;
          fall(blocker);
          break;
        }
        let step = group.speed * TICK * (now < creature.slowUntil ? 1 - creature.slow : 1);
        const [x, y] = place(creature.to, walker);
        const far = Math.hypot(x - creature.x, y - creature.y);
        step = Math.min(step, far);
        if (far > 0.01) {
          creature.x += ((x - creature.x) / far) * step;
          creature.y += ((y - creature.y) / far) * step;
        }
        if (far - step < 1) creature.at = creature.to;
      }
      for (let i = herd.length - 1; i >= 0; i--) if (herd[i]!.health <= 0) herd.splice(i, 1);
    }
    lost.push(missed);
    if (lives <= 0 || herd.length) {
      return { ...summary(), wave: number - 1, won: false };
    }
    money += (MATCH.clear + MATCH.clearGrowth * number) * players;
    for (const turret of turrets.values()) turret.health = turretHealth(turret.kind, turret.level);
    for (const turret of turrets.values()) turret.ready = 0;
    if (crateAfter(number) && !ROOFED.includes(plan.name) && random() < FETCHED) {
      const [prize, opener] = [prizeOf(random()), Math.floor(random() * players)];
      guns[opener] = Math.max(guns[opener]!, BETTER[prize]);
      if (prize === "grenades") grenades += 2;
    }
  }
  return { ...summary(), wave: MATCH.waves, won: true };

  function summary() {
    return { minutes: clock / 60, lost, turrets: turrets.size, level: levelFor(experience), broken, dealt };
  }
}
