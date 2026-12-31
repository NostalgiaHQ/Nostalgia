import { describe, expect, it } from "vitest";
import { waitAct, type WaitRow } from "./waiting";

const press = (key: string, open: WaitRow | null) => waitAct(key, false, open);

describe("the rows of the list while one waits", () => {
  it("open with P one after the other, and shut", () => {
    expect(press("P", null)).toEqual({ does: "open", row: "class" });
    expect(press("P", "class")).toEqual({ does: "open", row: "weapon" });
    expect(press("P", "weapon")).toEqual({ does: "open", row: null });
    expect(press("P", "start")).toEqual({ does: "open", row: "class" });
  });
  it("open the start with I", () => {
    expect(press("I", null)).toEqual({ does: "open", row: "start" });
    expect(press("I", "class")).toEqual({ does: "open", row: "start" });
    expect(press("I", "start")).toEqual({ does: "open", row: null });
  });
  it("take digits only while one is open, and open all with L", () => {
    expect(press("2", "class")).toEqual({ does: "pick" });
    expect(press("2", null)).toBeNull();
    expect(press("L", null)).toEqual({ does: "all" });
  });
  it("leave other keys to the game", () => {
    expect(press("W", "class")).toBeNull();
  });
  it("do one thing for one press: a key that is held says it again and again", () => {
    for (const key of ["P", "I", "L", "2"]) expect(waitAct(key, true, "class"), key).toEqual({ does: "taken" });
    expect(waitAct("W", true, "class")).toBeNull();
  });
});
