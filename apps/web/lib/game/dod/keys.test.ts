import { describe, expect, it } from "vitest";
import { classPicker, SOLDIERS } from "./classes";
import { type FrontKeys, routeFrontKey } from "./keys";
import { VOICE_MENUS } from "./voices";

const idle: FrontKeys = { menu: null, front: null, admin: null, voteKick: false, alive: true, mapOpen: false };
const press = (code: string, ctx: Partial<FrontKeys> = {}, shift = false) =>
  routeFrontKey(code, true, { ...idle, ...ctx }, shift);
/** Classes 1 to 8 allowed, the third and fifth full. */
const americans = { kind: "class", picker: classPicker(10, 0xff | (0b10100 << 16))! } as const;

describe("in the fight", () => {
  it("leaves the game its own keys", () => {
    for (const code of ["KeyW", "Space", "KeyR", "KeyK", "Digit3", "KeyZ", "KeyC"])
      expect(press(code)).toEqual({ take: false });
  });

  it("opens the maps, the chat, the scores and the menus", () => {
    expect(press("KeyM")).toEqual({ take: true, map: "toggle" });
    expect(press("KeyL")).toEqual({ take: true, map: "zoom" });
    expect(press("KeyU")).toEqual({ take: true, chat: "team" });
    expect(press("Comma").commands).toEqual(["changeclass"]);
    expect(press("Period").commands).toEqual(["changeteam"]);
    expect([press("Tab").scoreboard, routeFrontKey("Tab", false, idle).scoreboard]).toEqual([true, false]);
    expect(press("Escape")).toEqual({ take: true, pause: true });
    expect(press("Escape", { mapOpen: true })).toEqual({ take: true, map: "close" });
  });

  it("keeps the console shut, and gives admins their bar", () => {
    expect(press("Backquote")).toEqual({ take: true });
    expect(press("Backquote", { admin: "none" })).toEqual({ take: true });
    expect(press("Backquote", { admin: "admin" })).toEqual({ take: true, admin: true });
  });

  it("calls to our side: a key opens its menu, a number says it, the key again closes it", () => {
    expect(press("KeyV")).toEqual({ take: true, front: { kind: "voice", menu: 2 } });
    const open = { front: { kind: "voice", menu: 2 } } as const;
    expect(press("Digit6", open)).toEqual({ take: true, commands: ["voice_sniper"], front: null });
    expect(press("KeyV", open)).toEqual({ take: true, front: null });
    expect(press("KeyX", open)).toEqual({ take: true, front: { kind: "voice", menu: 1 } });
    expect(press("KeyV", { alive: false })).toEqual({ take: true });
    for (const { calls } of Object.values(VOICE_MENUS)) expect(calls).toHaveLength(9);
  });
});

describe("in a menu", () => {
  it("picks a side", () => {
    const team = { front: { kind: "team" } } as const;
    const sent = ["Digit1", "Digit2", "Digit3", "Digit4"].map((code) => press(code, team).commands?.[0]);
    expect(sent).toEqual(["jointeam 1", "jointeam 2", "jointeam 5", "jointeam 3"]);
    expect(press("Digit7", team)).toEqual({ take: true });
    expect(press("Escape", team)).toEqual({ take: true, front: null });
  });

  it("picks a class, any class, and not one that is full", () => {
    expect(press("Digit1", { front: americans })).toEqual({ take: true, commands: ["cls_garand"], front: null });
    expect(press("Digit3", { front: americans })).toEqual({ take: true });
    expect(press("KeyR", { front: americans })).toEqual({ take: true, commands: ["cls_random"], front: null });
  });

  it("gives a plugin's menu the numbers first", () => {
    const menu = { keys: 0b1, text: "", until: null } as unknown as FrontKeys["menu"];
    expect(press("Digit1", { menu, front: americans })).toEqual({
      take: true,
      commands: ["menuselect 1"],
      closeMenu: true,
    });
    expect(press("Digit2", { menu, front: americans })).toEqual({ take: true });
  });
});

it("goes to the next man and asks for a vote while we have no body", () => {
  expect(press("Space", { alive: false })).toEqual({ take: true, commands: ["follownext 0"] });
  expect(press("KeyK", { voteKick: true }).take).toBe(true);
});

it("never lets go of a key's release that it took, so the game isn't left with half of one", () => {
  for (const code of ["KeyM", "KeyL", "Comma", "KeyX", "KeyB"])
    expect(routeFrontKey(code, false, idle)).toEqual({ take: true });
  expect(routeFrontKey("Digit1", false, idle)).toEqual({ take: false });
  expect(routeFrontKey("Digit1", false, { ...idle, front: { kind: "team" } })).toEqual({ take: true });
});

describe("the class menus", () => {
  it("say which classes the server shut and which are full", () => {
    const shut = americans.picker.choices.map((it) => it.shut);
    expect(shut.slice(0, 5)).toEqual([null, null, "full", null, "full"]);
    expect(
      classPicker(10, 0b1)!
        .choices.map((it) => it.shut)
        .slice(0, 2),
    ).toEqual([null, "off"]);
  });

  it("are each side's, up to ten, on keys 1 to 0", () => {
    expect([10, 11, 12, 13, 14].map((menu) => classPicker(menu, 0)!.side)).toEqual([1, 1, 1, 2, 2]);
    expect(classPicker(14, 0x3ff)!.choices.map(({ key }) => key)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(classPicker(3, 0)).toBeNull();
    for (const [id, soldier] of SOLDIERS) expect(soldier.command, String(id)).toMatch(/^cls_\w+$/);
  });
});
