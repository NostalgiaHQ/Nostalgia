import { describe, expect, it } from "vitest";
import { megabytes, speedAt, spoken, stepState, timeLeft, waited } from "./progress";

describe("the loading card", () => {
  it("says how much has come", () => {
    expect(megabytes(46_853_694)).toBe("46.9");
    expect(megabytes(479_493_658)).toBe("479");
  });

  it("measures the speed over half a second or more, and starts over with a new download", () => {
    const start = speedAt(null, 0, 0);
    expect(speedAt(start, 1_000_000, 100)).toBe(start);
    const first = speedAt(start, 5_000_000, 1000);
    expect(first.perSecond).toBe(5_000_000);
    const slower = speedAt(first, 6_000_000, 2000);
    expect(slower.perSecond).toBeCloseTo(3_800_000);
    expect(speedAt(slower, 0, 3000).perSecond).toBe(0);
  });

  it("says how long is left only once it knows the speed", () => {
    expect(timeLeft(1000, 0)).toBe("");
    expect(timeLeft(20_000_000, 5_000_000)).toBe("about 4 s left");
    expect(timeLeft(1, 5_000_000)).toBe("about 1 s left");
    expect(timeLeft(600_000_000, 1_000_000)).toBe("about 10 min left");
  });

  it("is heard at each step, and at every quarter of a download", () => {
    const files = (received: number) => ({ received, total: 247_000_000, download: 247_000_000, name: "pak0.pk3" });
    const heard = [0, 10, 61, 62, 130, 200, 246].map((mb) =>
      spoken({ step: "files", files: files(mb * 1_000_000) }, false),
    );
    expect([...new Set(heard)]).toEqual([
      "Downloading 247 MB of game files",
      "25% of the game files are here",
      "50% of the game files are here",
      "75% of the game files are here",
    ]);
    expect(spoken({ step: "files", files: files(1) }, true)).toBe("Waiting for the server");
    expect(spoken({ step: "files", files: { ...files(0), download: 0 } }, true)).toBe("Loading the game files");
    expect(spoken({ step: "map", files: files(247_000_000) }, false)).toBe("Loading the map");
  });

  it("marks the steps before now as done", () => {
    expect((["engine", "files", "map", "join"] as const).map((step) => stepState(step, "map"))).toEqual([
      "done",
      "done",
      "now",
      "next",
    ]);
  });

  it("never goes back as the join goes on, with a download or without", () => {
    for (const download of [0, 100]) {
      const files = (received: number) => ({ received, total: 100, download, name: null });
      const seen = [
        waited({ step: "engine", files: files(0) }),
        waited({ step: "files", files: files(50) }),
        waited({ step: "files", files: files(100) }),
        waited({ step: "map", files: files(100) }),
        waited({ step: "join", files: files(100) }),
      ];
      expect(seen).toEqual(seen.toSorted((a, b) => a - b));
    }
  });
});
