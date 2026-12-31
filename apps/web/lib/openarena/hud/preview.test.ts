import { describe, expect, it } from "vitest";
import { OPENARENA } from "./match";
import { type MomentName, MOMENTS, previewMoment } from "./preview";

const NOW = 1_000_000;
const NAMES = Object.keys(MOMENTS) as MomentName[];

describe("the preview", () => {
  it.each(NAMES)("%s is a match our HUD shows, four and eight a side", (name) => {
    for (const aSide of [4, 8]) expect(OPENARENA.ours(previewMoment(name, NOW, aSide))).toBe(true);
  });

  it("brings about what each moment is for", () => {
    const seen = (name: MomentName) => previewMoment(name, NOW);
    expect(seen("frag").card).toMatchObject({ victim: "Sarge", medal: "excellent" });
    expect(seen("dead")).toMatchObject({ phase: "dead", death: { killer: 7, cause: "railgun" } });
    expect(seen("dready").warmup).toBe(5);
    expect(seen("dplay").story).toHaveLength(8);
    expect(seen("dplay").returning.map(({ item }) => item.name)).toEqual(["Heavy armour", "Mega health"]);
    expect(seen("tover").phase).toBe("over");
    expect(seen("flag")).toMatchObject({
      snap: { flag: "red" },
      flags: { red: { at: "taken" }, blue: { at: "home" } },
    });
    expect(seen("start").round?.counts).toBe(3);
    expect(seen("won").round?.ended).toMatchObject({ side: "blue" });
    expect(seen("watch")).toMatchObject({ phase: "watching", follows: 1 });
  });
});
