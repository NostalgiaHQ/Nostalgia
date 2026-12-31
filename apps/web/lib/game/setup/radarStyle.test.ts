import { describe, expect, it } from "vitest";
import { DEFAULT_RADAR_STYLE, type RadarStyle, RADAR_SIZES, radarSizeScale, radarStyleSummary } from "./radarStyle";
import { defaultSetup, parseSetup, storedSetup } from "./setup";

const mine: RadarStyle = { size: "small", shape: "round" };

describe("the radar's size and shape", () => {
  it("are kept with the rest of the setup", () => {
    const setup = { ...defaultSetup("Rook"), radar: mine };
    expect(parseSetup(JSON.parse(JSON.stringify(storedSetup(setup))), "Rook").radar).toEqual(mine);
  });

  it("are medium and round for a new player, and for a setup kept before there was a choice", () => {
    expect(defaultSetup("Rook").radar).toEqual({ size: "medium", shape: "round" });
    const { radar: _, ...before } = storedSetup(defaultSetup("Rook"));
    expect(parseSetup(before, "Rook").radar).toEqual(DEFAULT_RADAR_STYLE);
  });

  it("stay large and square for a player who kept them so, before the square had that name", () => {
    const large: RadarStyle = { size: "large", shape: "rectangular" };
    const setup = { ...defaultSetup("Rook"), radar: large };
    expect(parseSetup(JSON.parse(JSON.stringify(storedSetup(setup))), "Rook").radar).toEqual(large);
  });

  it("fall back alone when what was kept can't be read", () => {
    const kept = { ...storedSetup(defaultSetup("Rook")), fps: true, radar: { size: "huge", shape: "rectangular" } };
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
    expect(radarStyleSummary(DEFAULT_RADAR_STYLE)).toBe("Medium, round");
    expect(radarStyleSummary(mine)).toBe("Small, round");
    expect(radarStyleSummary({ size: "large", shape: "rectangular" })).toBe("Large, square");
  });
});
