import { describe, expect, it } from "vitest";
import type { ListRow, ListView } from "../hud/view";
import { isTaken, ROW, rowOf, rowSizes } from "./lists";

const row = (key: string, letter = "", locked = false): ListRow => ({
  key,
  letter,
  sign: null,
  text: `Row ${key}`,
  more: "",
  locked,
  act: { is: "none" },
});
const view: ListView = {
  opens: "voice",
  title: "Calls",
  to: "",
  rows: [row("1", "K"), row("2", "D", true), row("3")],
  back: null,
};

describe("the keys of a list", () => {
  it("pick a row by its digit or by the original's letter", () => {
    expect(rowOf(view, "1")?.text).toBe("Row 1");
    expect(rowOf(view, "K")?.text).toBe("Row 1");
    expect(rowOf(view, "3")?.text).toBe("Row 3");
  });
  it("pick nothing that is locked or not there", () => {
    expect(rowOf(view, "2")).toBeNull();
    expect(rowOf(view, "D")).toBeNull();
    expect(rowOf(view, "9")).toBeNull();
    expect(rowOf(view, "")).toBeNull();
  });
  it("keep the digits and their letters from the game", () => {
    expect(isTaken(view, "9")).toBe(true);
    expect(isTaken(view, "D")).toBe(true);
    expect(isTaken(view, "W")).toBe(false);
  });
});

describe("the letters of a row", () => {
  // Every letter half as wide as it is high.
  const measure = (text: string) => text.length / 2;
  it("are full size where they fit", () => {
    expect(rowSizes({ ...row("1", "I"), text: "Invite a player" }, measure)).toMatchObject({
      text: ROW.size,
      more: ROW.end,
    });
    expect(rowSizes({ ...row("1"), text: "Miller", more: "bot" }, measure)).toMatchObject({
      text: ROW.size,
      more: ROW.end,
    });
  });
  it("get smaller for a long name, down to a size one can read", () => {
    const long = rowSizes({ ...row("1"), sign: "medic", text: "SergeantMaximilian_41" }, measure);
    expect(long.text).toBeLessThan(ROW.size + 0.1);
    expect(rowSizes({ ...row("1"), text: "x".repeat(60) }, measure).text).toBe(ROW.least);
  });
  it("leave a row its own words beside a long name at its end", () => {
    const sizes = rowSizes(
      { ...row("1", "M"), sign: "medic", text: "Medic", more: "Maximilian, SergeantBaker" },
      measure,
    );
    expect(sizes.text).toBe(ROW.size);
    expect(sizes.more).toBe(ROW.endLeast);
  });
  it("keep a class whole beside two names as long as the game allows", () => {
    for (const text of ["Soldier", "Engineer", "Field ops", "Covert ops"]) {
      const more = "The_Longest_Name_The_Game_Allows_35, Another_Name_As_Long_As_It_Gets_355";
      const { text: size, keeps } = rowSizes({ ...row("1", "M"), sign: "medic", text, more }, measure);
      expect(size, text).toBe(ROW.size);
      expect(keeps, text).toBeGreaterThanOrEqual(measure(text) * size);
    }
    // A long name as the row's own words is what gives way.
    expect(rowSizes({ ...row("1"), text: "x".repeat(35), more: "bot" }, measure).keeps).toBeLessThan(120);
  });
});
