import { describe, expect, it } from "vitest";
import { restored, restoreMap } from "./mapTexts";

const ARENA = 'map "radar"\nlongname "Würzburg Radar"';
const OBJDATA = 'wm_objective_allied_desc 2 "Steal both of the Würzburg Radar Circuit Boards. (Now)"';

describe("a map's texts", () => {
  const json = JSON.stringify({
    longName: "W\uFFFDrzburg Radar",
    objectives: ["Steal both of the W\uFFFDrzburg\nRadar (N\uFFFDw)", "\uFFFDber (all)"],
  });

  it("get their letters back out of the map's own files", async () => {
    const files = new Map([
      ["scripts/radar.arena", ARENA],
      ["maps/radar.objdata", OBJDATA],
    ]);
    const packs = { text: async (path: string) => files.get(path) ?? null };
    // "Now" has no such letter, and "\uFFFDber" isn't there at all.
    expect(JSON.parse((await restoreMap(json, "radar", packs))!)).toEqual({
      longName: "Würzburg Radar",
      objectives: ["Steal both of the Würzburg\nRadar (N\uFFFDw)", "\uFFFDber (all)"],
    });
    expect(await restoreMap(json, "town", packs)).toBeNull();
  });

  it("are left alone where every letter came", async () => {
    const text = () => Promise.reject(new Error("nothing is read"));
    expect(await restoreMap('{"longName":"Würzburg"}', "radar", { text })).toBeNull();
  });

  it("may have signs that mean something in a pattern", () => {
    expect(restored('"(W\uFFFDrz.*"', "(Wurz.* (Würz.*")).toBe('"(Würz.*"');
  });
});
