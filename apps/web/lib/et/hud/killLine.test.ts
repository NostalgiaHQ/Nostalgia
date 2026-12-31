import { describe, expect, it } from "vitest";
import { fitNames, LETTERS, lineWidth } from "./killLine";

/** Every letter is half as wide as it is high. */
const measure = (text: string): number => [...text].length / 2;
/** How much of the line's room the names take. */
const taken = (names: ReturnType<typeof fitNames>): number =>
  names.reduce((sum, { lines, size, width }) => sum + Math.min(width, Math.max(...lines.map(measure)) * size), 0);

describe("the names in a line of who died by what", () => {
  it("are full size where they fit", () => {
    expect(fitNames(["Weber", "Vogel"], 300, measure)).toMatchObject([
      { lines: ["Weber"], size: LETTERS.size, cut: false },
      { lines: ["Vogel"], size: LETTERS.size, cut: false },
    ]);
  });

  it("leave a long one the room a short one doesn't need", () => {
    const [you, long] = fitNames(["You", "SergeantMaximilian_41"], 220, measure);
    expect(you!.size).toBe(LETTERS.size);
    expect(long!.width).toBe(Math.floor(220 - (3 / 2) * LETTERS.size));
    expect(long!.lines).toHaveLength(1);
  });

  it("stay in their room, both as long as the game allows, in a small window too", () => {
    const longest = ["The_Longest_Name_The_Game_Allows_35", "Another_Name_As_Long_As_It_Gets_355"];
    // 1024 x 640, where the HUD draws at 0.92, and 1440 x 900: without the ends, a gun and the gaps.
    for (const wide of [1024 / 0.92, 1440]) {
      const room = lineWidth(wide) - 84 - 58;
      const names = fitNames(longest, room, measure);
      expect(taken(names), String(wide)).toBeLessThanOrEqual(room);
      for (const [i, { lines, size, cut }] of names.entries()) {
        expect(lines.join("")).toBe(longest[i]);
        expect(lines).toHaveLength(2);
        expect(size).toBeGreaterThanOrEqual(LETTERS.least);
        expect(cut).toBe(false);
      }
    }
  });

  it("have a line that ends before the middle of the picture", () => {
    expect(lineWidth(1440)).toBe(480);
    expect(lineWidth(1024 / 0.92)).toBeLessThan(1024 / 0.92 / 2 - 150);
    expect(lineWidth(500)).toBe(280);
  });
});
