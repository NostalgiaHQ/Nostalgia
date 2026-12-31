import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fetchLetters, NAMES } from "./letters";

const brass = readFileSync(join(import.meta.dirname, "_brass.scss"), "utf8");
const listed = (name: string) => new RegExp(`\\n  --${name}: ([^;]+);`).exec(brass)?.[1];

describe("the letters", () => {
  it("measure a name in what the HUD writes it in", () => {
    expect(NAMES).toBe(`600 100px ${listed("type")}`);
  });

  it("are asked for in every weight before a name is measured, and tell when they have come", () => {
    const asked: string[] = [];
    let font = "";
    let done: (() => void) | undefined;
    const pen = {
      get font() {
        return font;
      },
      set font(value) {
        font = value;
      },
      measureText: () => {
        asked.push(font);
        return { width: 0 } as TextMetrics;
      },
    };
    let came = 0;
    fetchLetters({ addEventListener: (_: string, heard: never) => (done = heard) } as never, pen, () => came++);
    const weights = [500, 600, 700];
    expect(asked).toEqual(["type", "figures"].flatMap((name) => weights.map((w) => `${w} 10px ${listed(name)}`)));
    done?.();
    expect(came).toBe(1);
  });
});
