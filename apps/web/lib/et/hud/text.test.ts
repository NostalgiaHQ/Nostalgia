import { describe, expect, it } from "vitest";
import { byteLength, escapeText, linesOf, plain, readInfo, whole, words } from "./text";

describe("the texts of a server", () => {
  it("reads a name without its colours and the marks for translators", () => {
    expect(plain("^1Red ^7Fox")).toBe("Red Fox");
    expect(plain("[lon]Vote passed![lof] ")).toBe("Vote passed!");
    expect(plain("  two\n lines ")).toBe("two lines");
  });

  it("writes out letters the game sends by their numbers", () => {
    expect(plain("\\u{197}ngstr\\u{246}m")).toBe("Ångström");
    expect(plain("a\\u{7}b\\u{9999999}c")).toBe("abc");
  });

  it("sends such letters, and those the game would change, by their numbers", () => {
    expect(escapeText('50% "ą"; ok')).toBe("50\\u{37} \\u{34}\\u{261}\\u{34}\\u{59} ok");
    expect(plain(escapeText('50% "ą"; ok'))).toBe('50% "ą"; ok');
    expect(byteLength("ą")).toBe(2);
  });

  it("splits the game's own texts at stars, and leaves out its word for nothing", () => {
    expect(linesOf("Primary:*Break the *gate.**No Text Supplied")).toEqual(["Primary:", "Break the", "gate."]);
  });

  it("reads info strings with and without the first backslash, keys in any letters", () => {
    expect(readInfo("\\N\\Fox\\t\\2")).toMatchObject({ n: "Fox", t: "2" });
    expect(readInfo("a1\\0\\x1\\2\\odd")).toEqual(Object.assign(Object.create(null), { a1: "0", x1: "2" }));
    expect(readInfo("\\toString\\1").constructor).toBeUndefined();
  });

  it("reads numbers and quoted words", () => {
    expect([whole("12.7"), whole("x"), whole(undefined, -1)]).toEqual([12, 0, -1]);
    expect(words('cp "Two words" 3 ""')).toEqual(["cp", "Two words", "3", ""]);
    expect(words('cp "not closed')).toEqual(["cp", "not closed"]);
  });
});
