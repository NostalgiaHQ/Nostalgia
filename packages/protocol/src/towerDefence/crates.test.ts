import { describe, expect, it } from "vitest";
import { crateAfter, CRATES, prizeOf, PRIZES } from "./crates.ts";
import { MATCH } from "./rules.ts";

describe("supply crates", () => {
  it("come after every fifteenth wave, but not once the match is won", () => {
    const waves = Array.from({ length: MATCH.waves }, (_, i) => i + 1).filter(crateAfter);
    expect(waves).toEqual([15, 30, 45, 60, 75, 90]);
    expect(crateAfter(0)).toBe(false);
  });

  it("are on the ground with time left to fetch them before the next wave", () => {
    expect(CRATES.from / CRATES.sinks).toBeLessThan(MATCH.build / 2);
  });

  it("hold each thing as often as it should be", () => {
    expect(Object.values(PRIZES).reduce((sum, share) => sum + share, 0)).toBe(100);
    const found = Array.from({ length: 100 }, (_, i) => prizeOf((i + 0.5) / 100));
    for (const [prize, share] of Object.entries(PRIZES))
      expect(found.filter((each) => each === prize)).toHaveLength(share);
  });
});
