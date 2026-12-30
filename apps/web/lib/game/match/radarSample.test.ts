import { describe, expect, it } from "vitest";
import { radarRim, radarSpot } from "./radar";
import { radarSample, SAMPLE_ME, SAMPLE_VIEW } from "./radarSample";

describe("the settings window's radar", () => {
  it("shows teammates near, out of reach and on another floor, in both shapes", () => {
    const state = radarSample();
    const marks = Object.entries(state.radar.marks);
    expect(marks.length).toBeGreaterThan(3);
    for (const [player] of marks) {
      expect(Number(player)).not.toBe(SAMPLE_ME);
      expect(state.players[Number(player)]?.team).toBe(state.players[SAMPLE_ME]?.team);
    }
    for (const rim of [radarRim("rectangular", 140, 0), radarRim("round", 140, 10)]) {
      const spots = marks.map(([, mark]) => radarSpot(SAMPLE_VIEW, mark.to, rim));
      expect(spots.some((s) => s.edge)).toBe(true);
      expect(spots.some((s) => !s.edge)).toBe(true);
      expect(spots.some((s) => s.level === "above")).toBe(true);
    }
  });
});
