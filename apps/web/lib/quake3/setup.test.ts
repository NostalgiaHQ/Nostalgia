import { describe, expect, it } from "vitest";
import { gameName, keepSetup, readSetup, SETUP_KEY, startSetup } from "./setup";

const kept = (value: unknown) => ({
  getItem: (key: string) => (key === SETUP_KEY ? (typeof value === "string" ? value : JSON.stringify(value)) : null),
});

describe("a player's name", () => {
  it.each([
    ["BunnyHop", "BunnyHop"],
    ["  two   words ", "two words"],
    ['a"; quit; "b', "a quit b"],
    ["back\\slash %s", "backslash s"],
    ["^1Red^7Dot", "^1Red^7Dot"],
    ["Žaibas", "Zaibas"],
    ["x".repeat(40), "x".repeat(20)],
  ])("%j is %j in the game", (typed, name) => expect(gameName(typed)).toBe(name));
  it.each(["", "   ", '";\\', "^1^2", "Я"])("%j leaves no name", (typed) => expect(gameName(typed)).toBeNull());
});

describe("the setup kept in the browser", () => {
  it("starts with a guest's name, 1080p and the weapon on show", () => {
    expect(readSetup(null, () => 0)).toEqual({
      name: "Guest1000",
      size: "1080",
      weapon: true,
      fieldOfView: 90,
      sensitivity: 5,
      hud: true,
      weaponList: true,
      emotes: true,
      fps: true,
    });
  });

  it("comes back as it was kept", () => {
    const setup = { ...startSetup(), name: "BunnyHop", size: "720", weapon: false, fieldOfView: 110 } as const;
    let stored = "";
    keepSetup({ setItem: (_key, value) => void (stored = value) }, setup);
    expect(readSetup(kept(stored))).toEqual(setup);
  });

  it("starts over only the parts it can't read, and moves a number onto its slider", () => {
    const read = readSetup(kept({ name: "BunnyHop", size: "8k", weapon: "yes", fieldOfView: 93, sensitivity: 99 }));
    expect(read).toEqual({
      name: "BunnyHop",
      size: "1080",
      weapon: true,
      fieldOfView: 95,
      sensitivity: 15,
      hud: true,
      weaponList: true,
      emotes: true,
      fps: true,
    });
    expect(readSetup(kept({ hud: false, weaponList: false, emotes: false, fps: false }))).toMatchObject({
      hud: false,
      weaponList: false,
      emotes: false,
      fps: false,
    });
  });

  it("survives a browser that keeps nothing, and a value that isn't ours", () => {
    const refuses = () => {
      throw Error("refused");
    };
    expect(readSetup({ getItem: refuses }).size).toBe("1080");
    expect(readSetup(kept("{")).size).toBe("1080");
    expect(() => keepSetup({ setItem: refuses }, startSetup())).not.toThrow();
  });
});
