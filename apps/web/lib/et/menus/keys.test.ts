import { describe, expect, it } from "vitest";
import { arrowTo, menuKey, nameAt, rowKey } from "./keys";

const press = (code: string, key: string, more = {}) =>
  menuKey({ code, key, ctrlKey: false, metaKey: false, altKey: false, ...more });

describe("the keys of a menu", () => {
  it("are digits by their place, also on a French keyboard and at the right", () => {
    expect(press("Digit1", "1")).toBe("1");
    expect(press("Digit2", "é")).toBe("2");
    expect(press("Numpad7", "7")).toBe("7");
  });

  it("are letters by their place too, as the game's own keys are", () => {
    expect(press("KeyQ", "a")).toBe("Q");
    expect(press("KeyK", "K")).toBe("K");
    expect(press("KeyF", "а")).toBe("F");
    expect(["KeyV", "Numpad7", "Comma", "Tab", "F3"].map(nameAt)).toEqual(["V", "7", ",", "Tab", "F3"]);
  });

  it("pick a row by the letter it shows, or by their place where the letter is another alphabet's", () => {
    expect(rowKey({ code: "KeyQ", key: "a" })).toBe("A");
    expect(rowKey({ code: "Semicolon", key: "m" })).toBe("M");
    expect(rowKey({ code: "KeyF", key: "а" })).toBe("F");
    expect(rowKey({ code: "Digit2", key: "é" })).toBe("2");
    expect(rowKey({ code: "Escape", key: "Escape" })).toBe("");
  });

  it("are named by what they do", () => {
    expect(press("NumpadEnter", "Enter")).toBe("Enter");
    expect(press("Backspace", "Backspace")).toBe("Backspace");
    expect(press("F1", "F1")).toBe("F1");
    expect(press("Comma", ";")).toBe(",");
    expect(press("Period", ":")).toBe(".");
  });

  it("are the browser's with Ctrl, Alt or Command", () => {
    expect(press("KeyR", "r", { metaKey: true })).toBeNull();
    expect(press("Digit1", "1", { ctrlKey: true })).toBeNull();
    expect(press("KeyF", "f", { altKey: true })).toBeNull();
  });
});

describe("the arrows in a row", () => {
  it("go to the next one and around the ends", () => {
    expect(arrowTo("ArrowRight", 0, 3)).toBe(1);
    expect(arrowTo("ArrowDown", 2, 3)).toBe(0);
    expect(arrowTo("ArrowLeft", 0, 3)).toBe(2);
  });
  it("leave other keys alone", () => {
    expect(arrowTo("Tab", 0, 3)).toBeNull();
    expect(arrowTo("ArrowUp", 0, 0)).toBeNull();
  });
});
