import { describe, expect, it } from "vitest";
import { DEFAULT_RULES } from "../match/buy";
import { type KeyContext, routeKey } from "../match/keys";
import { tdKey, type TdKeys, tdMouse, tdWheel } from "./keys";

const turret = { kind: "gun", level: 2, col: 4, row: 5, mine: true } as const;
const building: TdKeys = {
  building: true,
  tool: true,
  stuck: false,
  screen: false,
  kinds: 3,
  pick: 1,
  target: [4, 5],
  turret: undefined,
};

describe("the keys of building", () => {
  it("takes the tablet in hand with N while there is time to build, with the turret picked last", () => {
    const empty = { ...building, tool: false };
    expect(tdKey("KeyN", empty)).toEqual({ screen: false, commands: ["td_tool 1", "td_pick 1"] });
    expect(tdKey("KeyN", { ...empty, building: false })).toBeNull();
    expect(tdKey("Digit1", empty)).toBeNull();
    expect(tdMouse(0, empty)).toBeNull();
    expect(tdWheel(1, empty)).toBeNull();
  });

  it("puts it away with N or Q", () => {
    for (const code of ["KeyN", "KeyQ"])
      expect(tdKey(code, building)).toEqual({ screen: false, commands: ["td_tool 0"] });
  });

  it("picks with digits and the wheel, round the list, and keeps other digits from the game's guns", () => {
    expect(tdKey("Digit3", building)).toEqual({ pick: 2, commands: ["td_pick 2"] });
    expect(tdKey("Digit5", building)).toEqual({});
    expect(tdKey("Digit5", { ...building, kinds: 6 })?.pick).toBe(4);
    expect(tdWheel(100, { ...building, kinds: 6, pick: 2 })?.pick).toBe(3);
    expect(tdWheel(100, { ...building, pick: 2 })?.pick).toBe(0);
    expect(tdWheel(-100, { ...building, pick: 0 })?.pick).toBe(2);
  });

  it("builds with a click, and upgrades and sells the turret looked at", () => {
    expect(tdMouse(0, building)).toEqual({ commands: ["td_build 1 4 5"] });
    expect(tdMouse(0, { ...building, target: null })).toEqual({});
    const at = { ...building, turret };
    expect(tdMouse(0, at)).toEqual({});
    expect(tdMouse(0, { ...at, screen: true })).toEqual({ commands: ["td_upgrade 4 5"] });
    expect(tdKey("KeyE", at)).toEqual({ commands: ["td_upgrade 4 5"] });
    expect(tdKey("KeyX", at)).toEqual({ commands: ["td_sell 4 5"] });
    expect(tdKey("KeyX", { ...at, turret: { ...turret, mine: false } })).toEqual({});
  });

  it("gets us out with F while we are stuck, tablet or not, and leaves F to the flashlight otherwise", () => {
    for (const tool of [true, false])
      expect(tdKey("KeyF", { ...building, tool, stuck: true })).toEqual({ commands: ["td_unstuck"] });
    expect(tdKey("KeyF", building)).toBeNull();
  });

  it("brings the map up and down, with Esc for down alone, and leaves walking to the game", () => {
    expect(tdKey("Tab", building)).toEqual({ screen: true });
    expect(tdMouse(2, { ...building, screen: true })).toEqual({ screen: false });
    expect(tdKey("Escape", { ...building, screen: true })).toEqual({ screen: false });
    expect(tdKey("Escape", building)).toBeNull();
    expect(tdKey("KeyW", building)).toBeNull();
  });
});

describe("the tablet among the game's other keys", () => {
  const ctx = (over: Partial<KeyContext> = {}): KeyContext => ({
    menu: null,
    buy: { open: false, first: null },
    team: "CT",
    rules: DEFAULT_RULES,
    buyZone: true,
    preview: 0,
    grenade: null,
    voteKick: false,
    admin: null,
    csdm: null,
    td: building,
    ...over,
  });

  it("gives Tab to the map with the tablet in hand, and to the scoreboard without it", () => {
    expect(routeKey("Tab", true, ctx())).toMatchObject({ take: true, td: { screen: true } });
    expect(routeKey("Tab", false, ctx())).toEqual({ take: true });
    expect(routeKey("Tab", true, ctx({ td: { ...building, tool: false } }))).toEqual({ take: true, scoreboard: true });
    expect(routeKey("Tab", true, ctx({ td: null }))).toEqual({ take: true, scoreboard: true });
  });

  it("leaves an open buy screen its digits, and chat its keys", () => {
    expect(routeKey("Digit1", true, ctx()).td).toMatchObject({ pick: 0 });
    expect(routeKey("Digit1", true, ctx({ buy: { open: true, first: null } })).td).toBeUndefined();
    expect(routeKey("KeyY", true, ctx())).toEqual({ take: true, chat: "all" });
  });

  it("lets a key that was down before the tablet came go up in the game", () => {
    expect(routeKey("KeyE", false, ctx())).toEqual({ take: false });
  });
});
