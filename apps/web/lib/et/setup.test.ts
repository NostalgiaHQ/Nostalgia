import { describe, expect, it } from "vitest";
import { EtSetup, FIELD_OF_VIEW, gameName, keepSetup, NAME_LENGTH, readSetup, SETUP_KEY, startSetup } from "./setup";

/** A browser's storage with one thing in it. */
function storage(kept: string | null = null) {
  const items = new Map(kept === null ? [] : [[SETUP_KEY, kept]]);
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

describe("a name for the game", () => {
  it("has nothing that would end it early", () => {
    expect(gameName('  Big\\  "Jo";e% ')).toBe("Big Joe");
    expect(gameName("Zoë")).toBe("Zoe");
    expect(gameName("^1Red ^aOther")).toBe("^1Red ^aOther");
    expect(gameName("n".repeat(60))).toHaveLength(NAME_LENGTH);
  });

  it("is none when only colours are left", () => {
    for (const text of ["", "   ", "^1", "^1 ^2", '\\";']) expect(gameName(text)).toBeNull();
  });
});

describe("the setup", () => {
  it("starts as one it takes", () => {
    const start = startSetup(() => 0.5);
    expect(EtSetup.parse(start)).toEqual(start);
    expect(start).toMatchObject({ size: "1080", fieldOfView: 90, sensitivity: 5, fps: false, joined: null });
  });

  it("comes back as it was kept", () => {
    const here = storage();
    const setup: EtSetup = {
      ...startSetup(),
      name: "Mole",
      volume: 25,
      inverted: true,
      fps: true,
      joined: { side: "axis", cls: "engineer", first: 23, second: 0 },
    };
    keepSetup(here, setup);
    expect(readSetup(here)).toEqual(setup);
  });

  it("starts a part over that can't be read, and keeps the rest", () => {
    const kept = { name: "^1", fieldOfView: 400, volume: 33, joined: { side: "both" }, weapon: false };
    const setup = readSetup(storage(JSON.stringify(kept)), () => 0);
    expect(setup.name).toBe(startSetup(() => 0).name);
    expect(setup).toMatchObject({ fieldOfView: FIELD_OF_VIEW.max, volume: 35, joined: null, weapon: false });
    expect(readSetup(storage("{"), () => 0)).toEqual(startSetup(() => 0));
    expect(readSetup(null, () => 0)).toEqual(startSetup(() => 0));
  });
});
