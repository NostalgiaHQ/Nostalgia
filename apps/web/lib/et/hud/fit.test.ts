import { describe, expect, it } from "vitest";
import { fitLine, fitName, MATE_NAME } from "./fit";

/** Every letter is half as wide as it is high. */
const measure = (text: string): number => [...text].length / 2;

describe("a name under a face", () => {
  it("stands on one line, in smaller letters when it is longer", () => {
    expect(fitName("Dunn", measure)).toEqual({ lines: ["Dunn"], size: MATE_NAME.size, cut: false });
    const longer = fitName("Kowalskis", measure);
    expect(longer.lines).toHaveLength(1);
    expect(longer.size).toBeLessThan(MATE_NAME.size);
    expect(longer.size).toBeGreaterThanOrEqual(MATE_NAME.two);
  });

  it("goes on two lines where its words meet", () => {
    expect(fitName("Captain Morgan", measure).lines).toEqual(["Captain", "Morgan"]);
    expect(fitName("SergeantPepper", measure).lines).toEqual(["Sergeant", "Pepper"]);
    expect(fitName("the_old_fox_12", measure).lines.join("")).toBe("the_old_fox_12");
  });

  it("is broken anywhere only where one line would be too small", () => {
    const { lines, cut } = fitName("abcdefghijklmnopqrst", measure);
    expect([lines.length, cut]).toEqual([2, false]);
    // Thirteen letters still fit on one line of the least size.
    expect(fitName("abcdefghijklm", measure).lines).toHaveLength(1);
  });

  it("ends with dots as the last way", () => {
    expect(fitName("x".repeat(40), measure)).toMatchObject({ size: MATE_NAME.least, cut: true });
  });

  it("does not break a letter of two parts", () => {
    const { lines } = fitName("😀".repeat(24), measure);
    expect(lines.every((line) => [...line].every((letter) => letter === "😀"))).toBe(true);
  });

  it("stays on one line in a table", () => {
    expect(fitLine("Dunn", 100, 14, measure)).toBe(14);
    expect(fitLine("x".repeat(16), 100, 14, measure)).toBe(12.5);
    expect(fitLine("x".repeat(60), 100, 14, measure)).toBe(11.5);
  });
});
