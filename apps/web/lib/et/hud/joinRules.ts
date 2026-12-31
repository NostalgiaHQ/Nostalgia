// What one may join as: which sides, classes and weapons are full, closed or need a skill, by the rules the server goes
// by, and what gives way when something is.
import {
  CLASSES,
  CLASS_NAMES,
  type ClassName,
  classNumber,
  classOf,
  otherSide,
  SIDE_NAMES,
  type Side,
} from "./classes";
import { CS, type Player, readLimit } from "./config";
import { levelsOf, type Match, ownSide, selfOf } from "./match";
import { SKILL_NAMES } from "./skills";
import { readInfo, whole } from "./text";
import type { Picks } from "./view";
import { type Arm, FIRST_ARMS, type HeavyLimit, LIMITED, SECOND_ARMS, weaponOf } from "./weapons";

/** Why something can't be picked, in a few words and in a sentence. Empty: it can. */
export interface Lock {
  locked: string;
  why: string;
}
export const OPEN: Lock = { locked: "", why: "" };
const NOT_HERE: Lock = { locked: "not here", why: "This server does not allow it" };
const AS_MANY = "As many as this server allows";

/** The game tells the classes, the starting places and the next start of a side to those on it, and to who is on none. */
export const knows = (state: Match, side: Picks["side"]): side is Side => {
  const on = ownSide(state);
  return side !== "watch" && (on === null || on === side);
};

/** The others on a side. */
export const others = (state: Match, side: Side): Player[] =>
  [...state.players.values()].filter(
    ({ client, team }) => client !== selfOf(state) && team === (side === "axis" ? 1 : 2),
  );

const limits = (state: Match) => readInfo(state.strings.get(CS.limits) ?? "");

/* ---- Sides ---- */

/** Bits of configstring 32. */
const SIDES_CLOSED = 32;
const EVEN_SIDES = 256;

export function sideLock(state: Match, side: Side): Lock {
  if (ownSide(state) === side) return OPEN;
  const settings = whole(state.strings.get(CS.toggles));
  const [here, there] = [others(state, side).length, others(state, otherSide(side)).length];
  const most = whole(limits(state).m);
  if (most > 0 && here >= most) return { locked: "Full", why: AS_MANY };
  if (settings & SIDES_CLOSED) return { locked: "Closed", why: "The server has closed the sides" };
  // The server lets nobody join a side that has more than the other.
  if (settings & EVEN_SIDES && here > there)
    return { locked: "Too many", why: `It has more players than the ${SIDE_NAMES[otherSide(side)]}` };
  return OPEN;
}

/* ---- Classes ---- */

export interface Use {
  taken: number;
  /** Null: as many as want. */
  most: number | null;
}
const isFull = ({ taken, most }: Use): boolean => most !== null && taken >= most;

/** Who plays a class now, or will from their next start, counts for its limit. */
export const classUse = (state: Match, side: Side, cls: ClassName): Use => {
  const men = others(state, side);
  return {
    taken: men.filter((man) => man.cls === cls || man.nextCls === cls).length,
    most: readLimit(limits(state)[`c${classNumber(cls)}`])?.of(men.length + 1) ?? null,
  };
};
export function classLock(state: Match, side: Side, cls: ClassName): Lock {
  if (!knows(state, side)) return OPEN;
  const use = classUse(state, side, cls);
  if (!isFull(use)) return OPEN;
  return use.most === 0 ? NOT_HERE : { locked: `${use.taken} of ${use.most}, full`, why: AS_MANY };
}

/* ---- Weapons ---- */

/** g_heavyWeaponRestriction: how many hundredths of a side may have the same heavy weapon. A rifle with grenades is none. */
const HEAVY: ReadonlySet<HeavyLimit> = new Set(["w0", "w1", "w2", "w3"]);

export function armUse(state: Match, side: Side, limit: HeavyLimit): Use {
  const men = others(state, side);
  const ids = LIMITED[limit];
  const share = HEAVY.has(limit) ? whole(state.rules.g_heavyweaponrestriction, 100) : 100;
  const own = readLimit(limits(state)[limit])?.of(men.length + 1) ?? null;
  const all = share < 100 ? Math.ceil(((men.length + 1) * share) / 100) : null;
  return {
    taken: men.filter(({ weapon, nextWeapon }) => ids.includes(weapon) || ids.includes(nextWeapon)).length,
    most: own === null || all === null ? (own ?? all) : Math.min(own, all),
  };
}
export function armLock(state: Match, side: Side, arm: Arm): Lock {
  if (arm.need) {
    const { skill, level } = arm.need;
    const has = levelsOf(state, selfOf(state))[skill];
    if (has < level)
      return {
        locked: `${SKILL_NAMES[skill]} ${has} of ${level}`,
        why: `Needs ${SKILL_NAMES[skill]}, level ${level}. You have ${has}`,
      };
  }
  if (!arm.limit || !knows(state, side)) return OPEN;
  const use = armUse(state, side, arm.limit);
  if (!isFull(use)) return OPEN;
  return use.most === 0 ? NOT_HERE : { locked: `${use.taken} of ${use.most} in use`, why: AS_MANY };
}

/** The arm of the number `id`, of whichever side. */
export const armOf = (arms: readonly Arm[], id: number): Arm | undefined =>
  arms.find((arm) => arm.id.axis === id || arm.id.allies === id);
/** The second weapons there are beside `first`: a soldier has no two submachine guns. */
export const secondsBeside = (cls: ClassName, first: Arm): readonly Arm[] =>
  SECOND_ARMS[cls].filter((arm) => arm.id.allies !== first.id.allies);

/* ---- What one has, and what gives way ---- */

/** What one comes back as at the next start, as the server knows it; null for one on no side. */
export function picksNow(state: Match): Picks | null {
  const n = state.numbers;
  const side = ownSide(state);
  if (!n || !side) return null;
  return {
    side,
    cls: classOf(n.nextClass) ?? classOf(n.class) ?? "soldier",
    first: n.nextWeapon || n.mainWeapon,
    second: n.nextSecondWeapon || n.secondWeapon,
    start: state.start?.chosen ?? 0,
  };
}
/** What the questions begin with: what one has, or the smaller side for one who joins. */
export function firstPicks(state: Match): Picks {
  const has = picksNow(state);
  if (has) return has;
  const side = others(state, "axis").length < others(state, "allies").length ? "axis" : "allies";
  return { side, cls: "soldier", first: 0, second: 0, start: 0 };
}

export interface Settled {
  picks: Picks;
  /** One line for what gave way; empty: nothing did. */
  said: string;
}

/** Another side for who joins and finds theirs shut; one on a side already stays with their wish. */
function settleSide(state: Match, side: Side): { side: Picks["side"]; said: string } {
  const lock = sideLock(state, side);
  if (!lock.locked || ownSide(state)) return { side, said: "" };
  const other = otherSide(side);
  if (sideLock(state, other).locked) return { side: "watch", said: "Neither side takes players now, so you watch." };
  return { side: other, said: `The ${SIDE_NAMES[side]} take nobody now, so you join the ${SIDE_NAMES[other]}.` };
}

/** The wish with what is possible in place of what is not. Weapons come as the numbers of the side. */
export function settle(state: Match, wish: Picks): Settled {
  const joined = wish.side === "watch" ? { side: wish.side, said: "" } : settleSide(state, wish.side);
  // One who watches keeps their class and weapons for when they change their mind.
  const side = joined.side === "watch" ? (ownSide(state) ?? "allies") : joined.side;
  const told = [joined.said];

  let { cls } = wish;
  if (joined.side !== "watch" && classLock(state, side, cls).locked) {
    const free = CLASS_NAMES.find((other) => !classLock(state, side, other).locked);
    if (free) {
      told.push(`${CLASSES[cls].name} is full, so you play ${CLASSES[free].name}.`);
      cls = free;
    }
  }

  const arms = FIRST_ARMS[cls];
  let first = armOf(arms, wish.first) ?? arms[0]!;
  if (first !== arms[0] && armLock(state, side, first).locked) {
    const [taken, own] = [weaponOf(first.id[side]).name, weaponOf(arms[0]!.id[side]).name];
    told.push(`The ${taken} is in use, so you carry the ${own}.`);
    first = arms[0]!;
  }

  const free = secondsBeside(cls, first).filter((arm) => !armLock(state, side, arm).locked);
  // The best one may have, as the game itself gives it.
  const second = armOf(free, wish.second) ?? free.at(-1);
  const start = state.starts.find(({ id }) => id === wish.start);
  const keeps = start && (knows(state, joined.side) ? start.side === joined.side || isLost(state, start.id) : false);
  return {
    picks: {
      side: joined.side,
      cls,
      first: first.id[side],
      second: second?.id[side] ?? 0,
      start: keeps ? start.id : 0,
    },
    said: told.filter(Boolean).join(" "),
  };
}

/** The place one has asked for belongs to the enemy now: the server keeps the wish until it is won back. */
export function isLost(state: Match, id: number): boolean {
  const side = ownSide(state);
  if (!side || id === 0 || state.start?.chosen !== id) return false;
  const start = state.starts.find((one) => one.id === id);
  return start !== undefined && (start.side !== side || start.closed);
}
