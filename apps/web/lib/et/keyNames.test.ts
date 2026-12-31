import { describe, expect, it } from "vitest";
import { keyName } from "./keyNames";
import { BINDS, PAGE_KEYS } from "./keys";

const french = new Map([
  ["KeyW", "z"],
  ["KeyQ", "a"],
  ["Comma", ";"],
  ["Digit2", "é"],
]);

describe("the name of a key", () => {
  it("is what is printed on it in the player's layout", () => {
    expect(["KeyW", "KeyQ", "Comma"].map((code) => keyName(code, french))).toEqual(["Z", "A", ";"]);
    expect(keyName("KeyZ", new Map([["KeyZ", "ß"]]))).toBe("ß");
    expect(keyName("Semicolon", new Map([["Semicolon", "ö"]]))).toBe("Ö");
  });

  it("is the English one where the layout isn't known, or is of another alphabet", () => {
    expect(["KeyW", "Comma", "Digit2"].map((code) => keyName(code))).toEqual(["W", ",", "2"]);
    expect(keyName("KeyV", new Map([["KeyV", "м"]]))).toBe("V");
    expect(keyName("KeyE", new Map([["KeyE", "´´"]]))).toBe("E");
  });

  it("is a digit's own, whatever the key types", () => {
    expect(keyName("Digit2", french)).toBe("2");
    expect([keyName("Numpad3"), keyName("NumpadAdd")]).toEqual(["Num 3", "Num +"]);
  });

  it("is a word for the others", () => {
    expect(["Space", "Tab", "ShiftLeft", "CapsLock", "F1", "Mouse2", "WheelUp"].map((code) => keyName(code))).toEqual([
      "Space",
      "Tab",
      "Shift",
      "Caps Lock",
      "F1",
      "Right button",
      "Wheel up",
    ]);
    // None is left with the name its code has.
    for (const code of [...Object.keys(BINDS), ...Object.values(PAGE_KEYS)])
      expect(keyName(code), code).not.toMatch(/^(Key|Digit|Numpad|Arrow|Mouse|Wheel[UD])/);
  });
});
