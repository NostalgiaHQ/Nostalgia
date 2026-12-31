import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { CHARACTERS } from "@/lib/openarena/characters";
import { describe, expect, it } from "vitest";
import { characterArt } from "./openarena";

describe("the pictures beside OpenArena's page", () => {
  const art = characterArt(resolve(import.meta.dirname, "../../.."));

  it("have every character a player may pick, a fighter for each side, and the faces", () => {
    const wanted = [...CHARACTERS.map(({ id }) => id), "sarge-blue", "liz-red", "faces"];
    expect(wanted.filter((name) => !existsSync(join(art, `${name}.webp`)))).toEqual([]);
  });

  it("say whose they are", () => {
    expect(existsSync(join(art, "CREDITS.txt"))).toBe(true);
  });
});
