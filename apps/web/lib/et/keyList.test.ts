import { describe, expect, it } from "vitest";
import { FPS_KEY } from "../shared/keys";
import { KEY_LIST, UNTOLD } from "./keyList";
import { BINDS, PAGE_KEYS } from "./keys";

describe("the list of keys", () => {
  const rows = KEY_LIST.flatMap(({ rows }) => rows);
  const told = rows.flatMap(({ keys }) => keys);

  it("has all that the keys do, in the game and on the page", () => {
    const said = new Set(told.map((code) => BINDS[code]));
    const missing = Object.entries(BINDS).filter(([code, command]) => !said.has(command) && !UNTOLD.includes(code));
    expect(missing).toEqual([]);
    expect(Object.values(PAGE_KEYS).filter((code) => !told.includes(code))).toEqual([]);
  });

  it("has no key twice, and none that does nothing", () => {
    expect(new Set(told).size).toBe(told.length);
    const known = [...Object.keys(BINDS), ...Object.values(PAGE_KEYS), "Backquote", "Escape", FPS_KEY];
    expect(told.filter((code) => !known.includes(code))).toEqual([]);
    expect(UNTOLD).toHaveLength(3);
  });
});
