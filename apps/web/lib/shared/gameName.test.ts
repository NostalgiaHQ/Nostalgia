import { describe, expect, it } from "vitest";
import { nameInGame, plainLetters } from "./gameName";

describe("a name in the game", () => {
  it.each([
    ["Jürgen", "Jurgen"],
    ["Žygis", "Zygis"],
    ["Łukasz", "Lukasz"],
    ["Søren Åkeßon", "Soren Akesson"],
    ["Đorđe", "Dorde"],
    ["Ｗｉｄｅ", "Wide"],
  ])("%j has the plain letters %j", (typed, name) => expect(nameInGame(typed, 35, /\^\d/g)).toBe(name));

  it("leaves out what has no plain form, and is none when that was all", () => {
    expect(plainLetters("Ярик")).not.toMatch(/[a-z]/i);
    expect(nameInGame("Ярик 7", 35, /\^\d/g)).toBe("7");
    expect(nameInGame("Ярик", 35, /\^\d/g)).toBeNull();
  });

  it("is cut after its letters have become plain", () => {
    expect(nameInGame("ß".repeat(20), 20, /\^\d/g)).toBe("s".repeat(20));
  });
});
