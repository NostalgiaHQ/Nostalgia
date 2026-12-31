import { describe, expect, it } from "vitest";
import { bindCommands, BINDS, gameKey, JUMP, keyFor, KEYS, keysFor, PAGE_KEYS } from "./keys";

describe("the keys", () => {
  it("have the game's own numbers", () => {
    // keycodes.h: letters and digits are their ASCII, the rest a list from 128, and what came later from 297.
    const numbers = Object.fromEntries(Object.entries(KEYS).map(([code, [number]]) => [code, number]));
    expect(numbers).toMatchObject({ KeyA: 97, KeyZ: 122, Digit0: 48, Digit9: 57, Space: 32, Backspace: 127 });
    expect(numbers).toMatchObject({ ArrowUp: 132, AltLeft: 136, ControlLeft: 137, ShiftLeft: 138, End: 144 });
    expect(numbers).toMatchObject({ F1: 145, F12: 156, F15: 159, Numpad7: 160, NumpadEqual: 177 });
    expect(numbers).toMatchObject({ Mouse0: 178, Mouse2: 179, Mouse1: 180, WheelDown: 183, WheelUp: 184 });
    expect(numbers).toMatchObject({ Backquote: 297, AltRight: 298, ControlRight: 299, ShiftRight: 300 });
  });

  it("are each another key, but for the two of a Mac's Command", () => {
    const all = Object.entries(KEYS).filter(([code]) => code !== "MetaRight");
    expect(new Set(all.map(([, [number]]) => number)).size).toBe(all.length);
    expect(new Set(all.map(([, [, name]]) => name)).size).toBe(all.length);
  });

  it("reach the game only when they do something there", () => {
    expect(gameKey("KeyW")).toBe(119);
    expect(gameKey(JUMP)).toBe(32);
    // The console, the browser's own menu key, and names every object has.
    for (const code of ["Backquote", "Escape", "ContextMenu", "toString", ""]) expect(gameKey(code)).toBeNull();
  });
});

describe("what the keys do", () => {
  it("is told to the game by its names for the keys, after it forgot its own", () => {
    const [first, ...binds] = bindCommands();
    expect(first).toBe("unbindall");
    expect(binds).toHaveLength(Object.keys(BINDS).length);
    expect(binds).toContain('bind w "+forward"');
    expect(binds).toContain('bind MOUSE1 "+attack"');
    expect(binds).toContain('bind 0 "weaponbank 10"');
    // A quote or a semicolon in a key's name would end the command.
    for (const bind of binds) expect(bind).toMatch(/^bind [^";\s]+ "[^";]+"$/);
  });

  it("is found by what it is, for the HUD to name", () => {
    expect(keyFor("+activate")).toBe("KeyF");
    expect(keysFor("+sprint")).toEqual(["ShiftLeft", "ShiftRight"]);
    expect(keyFor("dance")).toBe("");
  });

  it("is one thing for each: none of the page's own keys reaches the game", () => {
    const pages = Object.values(PAGE_KEYS);
    expect(new Set(pages).size).toBe(pages.length);
    expect(pages.filter((code) => gameKey(code) !== null)).toEqual([]);
    expect(pages.filter((code) => !(code in KEYS))).toEqual([]);
  });

  it("opens and answers nothing of the game's own: the page has the menus, the chat, the calls, the map and the votes", () => {
    const pages = /menu|message|limbo|map|score|toggle|openobj|fireteam|console|vote|^say/i;
    expect(Object.values(BINDS).filter((command) => pages.test(command))).toEqual([]);
  });
});
