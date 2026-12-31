import { describe, expect, it } from "vitest";
import { joiningAt } from "./connection";

describe("how far a join has come", () => {
  it.each([
    [0, "none"],
    [1, "none"],
    [3, "map"],
    [4, "map"],
    [5, "map"],
    [6, "map"],
    [7, "join"],
    [8, "playing"],
    [9, "none"],
  ])("state %i is %s", (state, at) => expect(joiningAt(state)).toBe(at));
});
