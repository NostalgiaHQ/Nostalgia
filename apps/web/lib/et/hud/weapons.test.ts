import { describe, expect, it } from "vitest";
import { isShape } from "./art";
import { carriedBy, CLASS_NAMES, classOf, startGrenades } from "./classes";
import { NO_LEVELS, rankName, readDigits, REWARDS, SKILL_NAMES, SKILLS } from "./skills";
import {
  COUNTED,
  FIRST_ARMS,
  inBits,
  isAimed,
  isHeavy,
  LIMITED,
  meansOf,
  SECOND_ARMS,
  WEAPONS,
  weaponOf,
} from "./weapons";

describe("weapons", () => {
  it("have a name and a drawing for every number a player can hold", () => {
    // 0 is none; 16, 18 and the like are the game's own steps between two weapons.
    const held = Array.from({ length: 55 }, (_, i) => i + 1).filter((id) => id !== 16 && id !== 18);
    expect(held.filter((id) => WEAPONS[id] === undefined)).toEqual([]);
    expect(weaponOf(200).name).toBe("");
  });

  it("are found among the engine's bits", () => {
    expect([inBits(3, 1 << 3, 0), inBits(31, 1 << 31, 0), inBits(35, 0, 1 << 3), inBits(3, 0, 1 << 3)]).toEqual([
      true,
      true,
      true,
      false,
    ]);
  });

  it("tell how somebody died, and what they did when nobody was to blame", () => {
    expect(meansOf(9)).toMatchObject({ name: "Thompson", art: "thompson" });
    expect(meansOf(32).words).toBe("fell too far");
    expect(meansOf(999)).toMatchObject({ name: "", words: "died" });
  });

  it("are counted by the server as 28, of which some are aimed", () => {
    expect(COUNTED).toHaveLength(28);
    expect(COUNTED.filter((_, i) => isAimed(i)).map(({ name }) => name)).toContain("Thompson");
    expect(isAimed(COUNTED.findIndex(({ name }) => name === "Dynamite"))).toBe(false);
  });

  it("that a class starts with exist on both sides, and each limit has those it counts", () => {
    const arms = CLASS_NAMES.flatMap((cls) => [...FIRST_ARMS[cls], ...SECOND_ARMS[cls]]);
    for (const { id, limit } of arms) {
      expect(weaponOf(id.axis).name).not.toBe("");
      expect(isShape(weaponOf(id.allies).art)).toBe(true);
      expect(limit ? LIMITED[limit] : [id.axis, id.allies]).toEqual(expect.arrayContaining([id.axis, id.allies]));
    }
    expect([isHeavy(49), isHeavy(8)]).toEqual([true, false]);
  });
});

describe("classes and skills", () => {
  it("carry more grenades with their first level", () => {
    expect(startGrenades("engineer", NO_LEVELS)).toBe(4);
    expect(startGrenades("engineer", { engineering: 1 })).toBe(8);
    expect(startGrenades("medic", { firstaid: 1 })).toBe(2);
    expect(startGrenades("medic", { engineering: 1 })).toBe(1);
    expect(carriedBy("covertops", NO_LEVELS).at(-1)).toEqual({ art: "grenade", count: 2 });
  });

  it("are read by the game's numbers", () => {
    expect([classOf(0), classOf(4), classOf(5), classOf(-1)]).toEqual(["soldier", "covertops", null, null]);
    expect(readDigits("1230004")).toMatchObject({ battlesense: 1, engineering: 2, firstaid: 3, disguise: 4 });
    expect(readDigits("")).toEqual(NO_LEVELS);
  });

  it("have four rewards each, and ranks on both sides", () => {
    for (const skill of SKILLS) {
      expect(SKILL_NAMES[skill]).not.toBe("");
      expect(REWARDS[skill]).toHaveLength(4);
    }
    expect([rankName(3, "allies"), rankName(3, "axis"), rankName(40, null)]).toEqual([
      "Sergeant",
      "Feldwebel",
      "Private",
    ]);
  });
});
