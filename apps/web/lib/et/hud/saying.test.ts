import { describe, expect, it } from "vitest";
import { nextHearer } from "../../shared/chatBox";
import { hearerOf, hearersFor } from "./saying";

describe("who hears what one types", () => {
  const all = hearersFor(true, true);

  it("goes by the key, as in the original", () => {
    expect(["KeyT", "KeyY", "KeyU", "KeyW"].map((code) => hearerOf(code, all))).toEqual([
      "all",
      "side",
      "fireteam",
      null,
    ]);
  });

  it("speaks to the side without a fireteam, and to everyone without a side", () => {
    expect(hearerOf("KeyU", hearersFor(true, false))).toBe("side");
    expect(["KeyT", "KeyY", "KeyU"].map((code) => hearerOf(code, hearersFor(false, false)))).toEqual([
      "all",
      "all",
      "all",
    ]);
  });

  it("goes round with Tab", () => {
    expect(nextHearer(all, "all")).toBe("side");
    expect(nextHearer(all, "fireteam")).toBe("all");
    expect(nextHearer(hearersFor(false, false), "all")).toBe("all");
  });

  it("sends the game's own commands", () => {
    expect(all.say("go", "fireteam")).toBe('say_buddy "go"');
    expect(all.say("  ", "all")).toBeNull();
  });
});
