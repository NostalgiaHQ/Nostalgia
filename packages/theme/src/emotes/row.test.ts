import { describe, expect, it } from "vitest";
import { emoteHints, moveMark, ROW_SIZE, rowAt, withEmote } from "./row.ts";
import { emotesOf } from "./codes.ts";

const MOST = 40;
const fits = (text: string) => text.length <= MOST;
const hints = (text: string, caret = text.length) => emoteHints(text, caret, "classic");

describe("the row of emoticons", () => {
  it("opens at a colon with the mode's own pictures first, and narrows with the letters", () => {
    expect(hints("gg :")).toEqual({ from: 3, found: emotesOf("classic") });
    expect(hints(":")?.found.slice(0, 4)).toEqual(["bomb", "defuse", "headshot", "flash"]);
    expect(hints("gg :d")?.found).toEqual(["defuse"]);
    expect(hints("gg :s")?.found).toEqual(["smile", "sad"]);
  });

  it.each(["gg", "", "gg :)", ":D", ":bomb:", ":zzz", "http:", "12:", "gg : "])("stays closed for %j", (text) =>
    expect(hints(text)).toBeNull(),
  );

  it("follows the caret, not the end of the line", () => {
    expect(hints("go :b now", 5)?.found).toEqual(["bomb"]);
    expect(hints("go :b now", 9)).toBeNull();
    // In the middle of a word.
    expect(hints("go :bo", 5)).toBeNull();
  });

  it("puts the code in place of what was typed, with one space after it and the caret there", () => {
    const put = (text: string, caret: number, name: "bomb" | "grin") =>
      withEmote(text, caret, hints(text, caret)!, name, fits);
    expect(put("gg :", 4, "grin")).toEqual({ text: "gg :D ", caret: 6 });
    expect(put("go :b now", 5, "bomb")).toEqual({ text: "go :bomb: now", caret: 10 });
  });

  it("leaves a line with no room for the code as it was", () => {
    const text = `${"a".repeat(MOST - 2)} :`;
    expect(withEmote(text, text.length, hints(text)!, "bomb", fits)).toEqual({ text, caret: text.length });
  });

  it("moves the marker round, and shows the part of the row it is in", () => {
    const all = emotesOf("classic");
    expect(moveMark(0, -1, all.length)).toBe(all.length - 1);
    expect(moveMark(all.length - 1, 1, all.length)).toBe(0);
    expect(rowAt(all, 0)).toEqual({ start: 0, shown: all.slice(0, ROW_SIZE) });
    for (let mark = 0; mark < all.length; mark++) {
      const { start, shown } = rowAt(all, mark);
      expect(shown).toHaveLength(ROW_SIZE);
      expect(shown[mark - start]).toBe(all[mark]);
    }
    expect(rowAt(["bomb"], 0).shown).toEqual(["bomb"]);
  });
});
