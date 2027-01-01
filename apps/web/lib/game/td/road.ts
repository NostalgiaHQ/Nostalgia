// The waves ahead, as the strip at the top and the banner name them (design/tower-defence.html, W2 and A1): worked out from
// the same rules as the server's. Pure, so it is unit tested.
import {
  CREATURES,
  type CreatureKind,
  experienceFor,
  isBossWave,
  levelFor,
  LEVELS,
  MATCH,
  POWERS,
  waveOf,
} from "@nostalgia/protocol/towerDefence";

export type Stop = { wave: number; boss: boolean; /** The creature the wave is known by. */ face: CreatureKind };
export type Comers = { kind: CreatureKind; count: number; name: string; powers: string[] };

/** The one that matters most in a wave: a boss, else the kind that costs the most lives, then the one with the most of it. */
function faceOf(wave: number): CreatureKind {
  const groups = waveOf(wave, 1).groups.toSorted(
    (a, b) => CREATURES[b.kind].lives - CREATURES[a.kind].lives || b.count - a.count,
  );
  return groups[0]!.kind;
}

/** The wave now and the `ahead` after it, as far as the last. */
export function roadFrom(wave: number, ahead = 4): Stop[] {
  const from = Math.max(1, wave);
  const count = Math.min(ahead, MATCH.waves - from) + 1;
  return Array.from({ length: count }, (_, i) => ({
    wave: from + i,
    boss: isBossWave(from + i),
    face: faceOf(from + i),
  }));
}

const SOME: Partial<Record<CreatureKind, string>> = { garg: "Gargantuas", assassin: "Assassins", gman: "G-Men" };
const plural = (kind: CreatureKind, count: number) =>
  count === 1 ? CREATURES[kind].name : (SOME[kind] ?? `${CREATURES[kind].name}s`);

/** Who comes in a wave, and what is special about them. */
export const comersOf = (wave: number): Comers[] =>
  waveOf(Math.max(1, wave), 1).groups.map(({ kind, count, powers }) => ({
    kind,
    count,
    name: plural(kind, count),
    powers: [
      ...(powers & POWERS.shine ? ["armoured"] : []),
      ...(powers & POWERS.leap ? ["leaping"] : []),
      ...(powers & POWERS.faint ? ["faint"] : []),
    ],
  }));

/** Our level, and how much of the next one we have, 0 to 1: full at the highest. */
export function progressOf(experience: number): { level: number; part: number } {
  const level = levelFor(experience);
  if (level >= LEVELS.most) return { level, part: 1 };
  const [from, to] = [experienceFor(level), experienceFor(level + 1)];
  return { level, part: (experience - from) / (to - from) };
}

/** Time left, as the strip shows it. */
export function countdown(endsAt: number | null, now: number): string | null {
  if (endsAt === null) return null;
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
}
