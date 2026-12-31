import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { OPENARENA_MODES } from "@nostalgia/protocol/modes";
import { expect, it } from "vitest";
import { faceAt, figureOf, FIGHTERS, lookOf } from "./fighter";

const app = join(import.meta.dirname, "../..");

it("shows the mode the list is narrowed to, or else the chosen server's", () => {
  expect(lookOf("oaelim", { mode: "oactf" })).toBe("oaelim");
  expect(lookOf("oaelim", undefined)).toBe("oaelim");
  expect(lookOf("all", { mode: "oactf" })).toBe("oactf");
  expect(lookOf("all", undefined)).toBe("oaffa");
  expect(lookOf("unknown", { mode: "unknown" })).toBe("oaffa");
});

it("has a picture, a face and a colour for every mode", () => {
  const looks = readFileSync(join(app, "src/styles/fighter/_looks.scss"), "utf8");
  for (const mode of OPENARENA_MODES) {
    const picture = figureOf(mode).replace("/fighters/", "");
    expect(existsSync(join(app, "../play/src/openarena/art", picture)), picture).toBe(true);
    expect(looks).toContain(`"${mode}": (`);
  }
  expect(new Set(OPENARENA_MODES.map(faceAt)).size).toBe(OPENARENA_MODES.length);
  expect(new Set(Object.values(FIGHTERS)).size).toBe(OPENARENA_MODES.length);
});
