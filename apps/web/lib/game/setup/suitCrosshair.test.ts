import { describe, expect, it } from "vitest";
import { defaultSetup, parseSetup, storedSetup } from "./setup";
import { DEFAULT_SUIT_CROSSHAIR, suitCrosshairSummary } from "./suitCrosshair";

const mine = { shape: "dot", colour: "white", size: "large", edge: false, translucent: true, bare: false } as const;

describe("Half-Life's crosshair as the player set it", () => {
  it("is kept with the profile, apart from Counter-Strike's", () => {
    const setup = { ...defaultSetup("Gordon"), suitCrosshair: mine };
    const back = parseSetup(JSON.parse(JSON.stringify(storedSetup(setup))), "Gordon");
    expect(back.suitCrosshair).toEqual(mine);
    expect(back.crosshair).toEqual(defaultSetup("Gordon").crosshair);
  });

  it("starts by weapon and amber, for a profile from before it and for one it can't read", () => {
    const { suitCrosshair: _, ...before } = storedSetup(defaultSetup("Gordon"));
    expect(parseSetup(before, "Gordon").suitCrosshair).toEqual(DEFAULT_SUIT_CROSSHAIR);
    const broken = parseSetup({ ...before, fps: true, suitCrosshair: { ...mine, colour: "pink" } }, "Gordon");
    expect(broken.suitCrosshair).toEqual(DEFAULT_SUIT_CROSSHAIR);
    expect(broken.fps).toBe(true);
  });

  it("is said in words", () => {
    expect(suitCrosshairSummary(DEFAULT_SUIT_CROSSHAIR)).toBe("By weapon, amber");
    expect(suitCrosshairSummary({ ...mine, shape: "crossdot", colour: "lightblue" })).toBe("Cross and dot, light blue");
  });
});
