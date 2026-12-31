import { describe, expect, it } from "vitest";
import { codeOf, EMOTE_MODES, emoteModeOf, emoteParts, emotesOf, MOOD_NAMES, MOODS, NAMED } from "./codes.ts";

/** The line with each picture as <name>. */
const read = (text: string, mode: Parameters<typeof emoteParts>[1] = "classic") =>
  emoteParts(text, mode)
    .map((part) => (typeof part === "string" ? part : `<${part.name}>`))
    .join("");

describe("emoticons in a line", () => {
  it("reads every way to type a mood, in every mode", () => {
    for (const mode of EMOTE_MODES)
      for (const mood of MOOD_NAMES)
        for (const code of [...MOODS[mood], `:${mood}:`]) expect(read(code, mode), code).toBe(`<${mood}>`);
  });

  it("reads each mode's own names, and leaves another mode's as text", () => {
    for (const mode of EMOTE_MODES) for (const name of NAMED[mode]) expect(read(codeOf(name), mode)).toBe(`<${name}>`);
    expect(read("plant the :bomb: :)", "classic")).toBe("plant the <bomb> <smile>");
    expect(read("plant the :bomb: :)", "zombie")).toBe("plant the :bomb: <smile>");
    expect(read(":rocket:", "classic")).toBe(":rocket:");
  });

  it("reads codes in a row, and with a full stop after them", () => {
    expect(read(":):D:bomb::bomb: gg")).toBe("<smile><grin><bomb><bomb> gg");
    expect(read("sorry :(.")).toBe("sorry <sad>.");
    expect(read(">:( :'( xD!")).toBe("<angry> <cry> <laugh>!");
  });

  it("keeps the line as it was typed around them", () => {
    expect(emoteParts("  gg   :)  wp ", "classic")).toEqual(["  gg   ", { name: "smile", code: ":)" }, "  wp "]);
    expect(emoteParts("no faces here", "classic")).toEqual(["no faces here"]);
    expect(emoteParts("", "classic")).toEqual([]);
  });

  it.each([
    "http://example.com/:D",
    "https://example.com:8080/x",
    "C:\\Data D:\\Games",
    "models/player:bomb:.mdl",
    "it's 12:30:05",
    "3:0 to us, 16:14",
    "de_dust2:Dust",
    "ratio 2:1:)x",
    "(plan B)",
    "go (long or B) now",
    "BXD xDe",
    ": ) ; ) :",
  ])("leaves %j alone", (text) => expect(emoteParts(text, "classic")).toEqual([text]));

  it("still takes sunglasses after a closed bracket", () => {
    expect(read("(long) B)")).toBe("(long) <cool>");
    // The sad face's bracket isn't one.
    expect(read("we lost :( still B)")).toBe("we lost <sad> still <cool>");
    expect(read("(plan A :) or B)")).toBe("(plan A <smile> or B)");
  });
});

describe("the sets", () => {
  it("are one for each mode, with ten moods and four names of its own, or Day of Defeat's eight", () => {
    expect(EMOTE_MODES).toHaveLength(18);
    for (const mode of EMOTE_MODES) {
      expect(new Set(emotesOf(mode)).size, mode).toBe(mode.startsWith("dod") ? 18 : 14);
      for (const name of NAMED[mode]) expect(name).toMatch(/^[a-z]+$/);
    }
  });

  it("have Classic's for a mode we don't know", () => {
    expect(emoteModeOf("hlctf")).toBe("hlctf");
    expect(emoteModeOf("unknown")).toBe("classic");
    expect(emoteModeOf(undefined)).toBe("classic");
  });
});
