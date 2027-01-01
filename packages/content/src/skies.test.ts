import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createGameContent } from "./host";
import { bsp } from "./fixtures";
import { buildSkies, paletteTga, SKY_SIDES, skyNames, skySources } from "./skies";

const REPO = resolve(import.meta.dirname, "../../..");
let root: string;
beforeEach(() => (root = mkdtempSync(join(tmpdir(), "skies-"))));
afterEach(() => rmSync(root, { recursive: true, force: true }));

async function picture(sky: string, side: string, size = 4) {
  mkdirSync(join(root, "from", sky), { recursive: true });
  await sharp({ create: { width: size, height: size, channels: 3, background: { r: 200, g: 100, b: 50 } } })
    .webp({ lossless: true })
    .toFile(join(root, "from", sky, `${side}.webp`));
}

describe("the TGA the engine's sky loader reads", () => {
  it("has a palette in blue, green, red order and its pixels from the top left", () => {
    const tga = paletteTga(2, 1, Uint8Array.of(255, 128, 0, 1, 2, 3));
    expect([...tga.subarray(0, 18)]).toEqual([0, 1, 1, 0, 0, 0, 1, 24, 0, 0, 0, 0, 2, 0, 1, 0, 8, 0x20]);
    expect([...tga.subarray(18, 24)]).toEqual([0, 128, 255, 3, 2, 1]);
    expect([...tga.subarray(18 + 768)]).toEqual([0, 1]);
  });

  it("refuses more colours than a palette holds, and pixels that don't fill the picture", () => {
    const colors = Uint8Array.from({ length: 257 * 3 }, (_, i) =>
      i % 3 === 0 ? Math.floor(i / 3) & 255 : i > 767 ? 1 : 0,
    );
    expect(() => paletteTga(257, 1, colors)).toThrow("256 colours");
    expect(() => paletteTga(2, 2, new Uint8Array(3))).toThrow("need 12 bytes");
  });
});

describe("building the skies", () => {
  it("writes each side under the name the engine asks for, no wider than 768", async () => {
    for (const side of SKY_SIDES) await picture("night", side, side === "up" ? 800 : 4);
    expect(await buildSkies(join(root, "from"), join(root, "to"), sharp)).toEqual(["night"]);
    const file = (side: string) => readFileSync(join(root, "to/gfx/env", `night${side}.tga`));
    expect(file("up").readUInt16LE(12)).toBe(768);
    expect(file("dn").readUInt16LE(12)).toBe(4);
    const [b, g, r] = file("ft").subarray(18, 21);
    expect([r, g, b]).toEqual([200, 100, 50]);
  });

  it("leaves a file alone that is newer than its picture, and makes it again after a change", async () => {
    for (const side of SKY_SIDES) await picture("night", side);
    const build = () => buildSkies(join(root, "from"), join(root, "to"), sharp);
    await build();
    const target = join(root, "to/gfx/env/nightup.tga");
    const later = new Date(Date.now() + 60_000);
    utimesSync(target, later, later);
    await build();
    expect(statSync(target).mtimeMs).toBeCloseTo(later.getTime(), -2);
    const changed = new Date(Date.now() + 120_000);
    utimesSync(join(root, "from/night/up.webp"), changed, changed);
    await build();
    expect(statSync(target).mtimeMs).toBeLessThan(later.getTime());
  });

  it("throws when a sky lacks a side, which the engine would draw as no sky at all", async () => {
    await picture("night", "up");
    await expect(buildSkies(join(root, "from"), join(root, "to"), sharp)).rejects.toThrow("Sky pictures missing");
  });
});

describe("the skies we ship", () => {
  it("are whole, and leave the maps alone whose own sky the owner kept", async () => {
    const names = skyNames(skySources(REPO));
    expect(names).toHaveLength(19);
    for (const kept of ["arcn", "backalley", "blue", "city", "cx", "desert", "hs_", "morningdew", "snow", "snowlake_"])
      expect(names).not.toContain(kept);
    for (const name of names)
      for (const side of SKY_SIDES) {
        const { width, height } = await sharp(join(skySources(REPO), name, `${side}.webp`)).metadata();
        expect([name, side, width]).toEqual([name, side, height]);
      }
  });

  it("take the place of the game's sky for a map that names it, in any case", async () => {
    const map = bsp('{\n"classname" "worldspawn"\n"skyname" "Night"\n}\n', []);
    mkdirSync(join(root, "game/cstrike/maps"), { recursive: true });
    mkdirSync(join(root, "game/cstrike/gfx/env"), { recursive: true });
    writeFileSync(join(root, "game/cstrike/maps/de_test.bsp"), map);
    for (const side of SKY_SIDES) {
      await picture("night", side);
      writeFileSync(join(root, "game/cstrike/gfx/env", `Night${side}.tga`), "old");
      writeFileSync(join(root, "game/cstrike/gfx/env", `night${side}.bmp`), "older");
    }
    await buildSkies(join(root, "from"), join(root, "to"), sharp);
    const host = createGameContent({
      game: join(root, "game"),
      server: join(root, "server"),
      pack: join(root, "to"),
      base: [],
      precache: () => [],
    });
    const skies = host.manifest("de_test")!.files.filter((f) => f.path.includes("gfx/env"));
    // The six TGAs, which the engine looks for first: no BMPs beside them, to download for nothing.
    expect(skies.map((f) => f.path).sort()).toEqual(SKY_SIDES.map((side) => `cstrike/gfx/env/night${side}.tga`).sort());
    expect(host.gameFile("cstrike/gfx/env/nightup.tga")).toBe(join(root, "to/gfx/env/nightup.tga"));
  });
});
