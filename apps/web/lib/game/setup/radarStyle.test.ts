import { describe, expect, it } from "vitest";
import { DEFAULT_RADAR_STYLE, type RadarStyle, RADAR_SIZES, radarSizeScale, radarStyleSummary } from "./radarStyle";
import { defaultSetup, parseSetup, storedSetup } from "./setup";

const mine: RadarStyle = { size: "small", shape: "round" };

describe("the radar's size and shape", () => {
  it("are kept with the rest of the setup", () => {
    const setup = { ...defaultSetup("Rook"), radar: mine };
    expect(parseSetup(JSON.parse(JSON.stringify(storedSetup(setup))), "Rook").radar).toEqual(mine);
  });

  it("stay as the radar always was for a new player, and for a setup kept before there was a choice", () => {
    expect(defaultSetup("Rook").radar).toEqual({ size: "large", shape: "rectangular" });
    const { radar: _, ...before } = storedSetup(defaultSetup("Rook"));
    expect(parseSetup(before, "Rook").radar).toEqual(DEFAULT_RADAR_STYLE);
  });

  it("fall back alone when what was kept can't be read", () => {
    const kept = { ...storedSetup(defaultSetup("Rook")), fps: true, radar: { size: "huge", shape: "round" } };
    const setup = parseSetup(kept, "Rook");
    expect(setup.radar).toEqual(DEFAULT_RADAR_STYLE);
    expect(setup.fps).toBe(true);
  });

  it("draw Large at its full size and the others smaller, each less than the one before", () => {
    expect(radarSizeScale("large")).toBe(1);
    const scales = RADAR_SIZES.map((s) => radarSizeScale(s.id));
    expect(scales).toEqual([...scales].sort((a, b) => b - a));
    expect(new Set(scales).size).toBe(scales.length);
  });

  it("are summed up in a few words", () => {
    expect(radarStyleSummary(DEFAULT_RADAR_STYLE)).toBe("Large, rectangular");
    expect(radarStyleSummary(mine)).toBe("Small, round");
  });
});
