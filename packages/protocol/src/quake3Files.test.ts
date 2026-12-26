import { describe, expect, it } from "vitest";
import { DEMO_PACK, MAIN_PACK, mainPackProblem } from "./quake3Files";

describe("a file brought as the full game's main pack", () => {
  it("is worth reading only at the right size", () => {
    expect(mainPackProblem(MAIN_PACK.size)).toBeNull();
    expect(mainPackProblem(5, 5)).toBeNull();
  });

  it("is told apart from the demo's, a copy cut short, and other files", () => {
    expect(mainPackProblem(DEMO_PACK.size)).toBe("It is the demo's pak0.pk3 (47 MB). The full game's is about 479 MB.");
    expect(mainPackProblem(300_000_000)).toMatch(/^It is 300 MB\. .*about 479 MB.*cut short/);
    expect(mainPackProblem(374_405)).toMatch(/^It is 0\.4 MB\./);
    expect(mainPackProblem(700_000_000)).toMatch(/^It is 700 MB, so it is another file\./);
  });
});
