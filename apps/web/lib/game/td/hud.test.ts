import { experienceFor, isBossWave, LEVELS, MATCH, TD_MUSIC } from "@nostalgia/protocol/towerDefence";
import { describe, expect, it } from "vitest";
import { DEFAULT_MUSIC, gainOf, keepMusic, readMusic, trackOf } from "./music";
import { comersOf, countdown, progressOf, roadFrom } from "./road";
import { onCorners, unmirrored } from "./tablet";

describe("the road ahead", () => {
  it("names the wave now and the next four, as far as the last, and starts at the first", () => {
    expect(roadFrom(8).map(({ wave }) => wave)).toEqual([8, 9, 10, 11, 12]);
    expect(roadFrom(0)[0]!.wave).toBe(1);
    expect(roadFrom(MATCH.waves - 1)).toHaveLength(2);
    for (const { wave, boss } of roadFrom(8)) expect(boss).toBe(isBossWave(wave));
  });

  it("says who comes, in their number", () => {
    for (let wave = 1; wave <= MATCH.waves; wave++)
      for (const { name, count } of comersOf(wave)) {
        expect(count).toBeGreaterThan(0);
        expect(name).not.toBe("");
      }
    expect(comersOf(1)[0]!.name.endsWith("s")).toBe(true);
  });

  it("fills our level's ring as the next one nears, and leaves it full at the highest", () => {
    expect(progressOf(0)).toEqual({ level: 1, part: 0 });
    const half = (experienceFor(3) + experienceFor(4)) / 2;
    expect(progressOf(half)).toEqual({ level: 3, part: 0.5 });
    expect(progressOf(experienceFor(LEVELS.most))).toEqual({ level: LEVELS.most, part: 1 });
  });

  it("counts down to nothing and no further", () => {
    expect(countdown(65_000, 0)).toBe("1:05");
    expect(countdown(1000, 9000)).toBe("0:00");
    expect(countdown(null, 0)).toBeNull();
  });
});

describe("the music", () => {
  const boss = Array.from({ length: MATCH.waves }, (_, i) => i + 1).find(isBossWave)!;
  it("plays while creatures walk, heavier for a boss, and not at all when it is off", () => {
    expect(trackOf({ phase: "fight", wave: 1 }, DEFAULT_MUSIC)).toBe(TD_MUSIC[DEFAULT_MUSIC.theme].walk);
    expect(trackOf({ phase: "fight", wave: boss }, DEFAULT_MUSIC)).toBe(TD_MUSIC[DEFAULT_MUSIC.theme].boss);
    expect(trackOf({ phase: "build", wave: 1 }, DEFAULT_MUSIC)).toBeNull();
    expect(trackOf({ phase: "fight", wave: 1 }, { ...DEFAULT_MUSIC, volume: "off" })).toBeNull();
    expect(trackOf(null, DEFAULT_MUSIC)).toBeNull();
    expect(gainOf({ ...DEFAULT_MUSIC, volume: "off" })).toBe(0);
  });

  it("keeps the choice, and goes back to the default from anything else", () => {
    const kept = new Map<string, string>();
    const storage = {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
    };
    expect(readMusic(storage)).toEqual(DEFAULT_MUSIC);
    keepMusic(storage, { volume: "quiet", theme: "desert" });
    expect(readMusic(storage)).toEqual({ volume: "quiet", theme: "desert" });
    for (const key of kept.keys()) kept.set(key, '{"volume":"deafening"}');
    expect(readMusic(storage)).toEqual(DEFAULT_MUSIC);
    expect(readMusic(null)).toEqual(DEFAULT_MUSIC);
  });
});

describe("the picture on the tablet's glass", () => {
  const corners = [
    { x: 100, y: 50 },
    { x: 300, y: 80 },
    { x: 280, y: 200 },
    { x: 90, y: 180 },
  ] as const;
  /** Where the matrix puts a point of the element. */
  function put(matrix: string, x: number, y: number) {
    const m = matrix.slice(9, -1).split(",").map(Number);
    const w = m[3]! * x + m[7]! * y + m[15]!;
    return { x: (m[0]! * x + m[4]! * y + m[12]!) / w, y: (m[1]! * x + m[5]! * y + m[13]!) / w };
  }

  it("lies with its corners on the glass's", () => {
    const matrix = onCorners(570, 390, corners)!;
    [
      [0, 0],
      [570, 0],
      [570, 390],
      [0, 390],
    ].forEach(([x, y], i) => {
      const at = put(matrix, x!, y!);
      expect(at.x).toBeCloseTo(corners[i]!.x, 1);
      expect(at.y).toBeCloseTo(corners[i]!.y, 1);
    });
  });

  it("is turned back where the game draws hands as in a mirror", () => {
    const [a, b, c, d] = corners;
    expect(unmirrored(corners)).toEqual(corners);
    expect(unmirrored([b, a, d, c])).toEqual(corners);
  });

  it("is none without four corners", () => {
    const spot = { x: 5, y: 5 };
    expect(onCorners(570, 390, [spot, spot, spot, spot])).toBeNull();
  });
});
