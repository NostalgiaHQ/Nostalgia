import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { expect, it } from "vitest";
import { bsp } from "../../../../packages/content/src/fixtures";
import { GameManifest } from "../../../../packages/protocol/src/content";
import { webMods } from "../../../../packages/protocol/src/gameMods";
import { copyFileLists } from "../../../server/scripts/file-lists.ts";
import { createDirectContent } from "./direct";

it("starts for every game on the file lists the server's build puts beside it", () => {
  const dir = mkdtempSync(join(tmpdir(), "direct-lists-"));
  try {
    copyFileLists(dir);
    for (const mod of webMods)
      expect(
        () => createDirectContent({ dir, mod, game: dir, server: join(dir, "server"), running: () => null }),
        mod,
      ).not.toThrow();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it("serves only the running map and public files, without local configs or executable modules", async () => {
  const dir = mkdtempSync(join(tmpdir(), "direct-play-"));
  try {
    const port = 27015;
    const status = {
      name: "Test",
      port,
      players: 1,
      bots: 0,
      slots: 8,
      map: "de_test",
      amxx: true,
      version: "1",
      mode: "classic" as const,
      locked: true,
    };
    writeFileSync(join(dir, "base-files.txt"), "cstrike/config.cfg\ncstrike/liblist.gam\n");
    mkdirSync(join(dir, "cstrike/maps"), { recursive: true });
    writeFileSync(join(dir, "cstrike/maps/de_test.bsp"), bsp("{}", []));
    writeFileSync(join(dir, "cstrike/config.cfg"), "private");
    writeFileSync(join(dir, "cstrike/liblist.gam"), "public");
    let online = true;
    const page = createDirectContent({
      dir,
      mod: "cstrike",
      game: dir,
      server: join(dir, "server"),
      bundles: join(dir, "bundles"),
      running: () => (online ? status : null),
    });
    const get = async (path: string, map = "de_test") => page(path, new URLSearchParams({ map }));
    expect(await get("server.json")).toEqual({ kind: "json", body: status });
    expect((await get("content/manifest.json", "de_other")).kind).toBe("missing");
    const manifest = await get("content/manifest.json");
    expect(JSON.stringify(manifest)).toContain("de_test.bsp");
    // Its files compressed, and nothing the list doesn't have.
    const { bundles } = GameManifest.parse(manifest.kind === "json" && manifest.body);
    const bundle = await get(`content/bundles/${bundles![0]!.id}.bin`);
    expect(gunzipSync(readFileSync((bundle as { file: string }).file)).toString()).toContain("public");
    expect((await get(`content/bundles/${"0".repeat(64)}.bin`)).kind).toBe("missing");
    expect((await get("content/bundles/../config.cfg")).kind).toBe("missing");
    expect((await get("content/files/cstrike/liblist.gam")).kind).toBe("file");
    for (const path of [
      "content/files/cstrike/config.cfg",
      "content/engine/xash.wasm",
      "content/custom/cstrike/config.cfg",
      "admin",
    ])
      expect((await get(path)).kind).toBe("missing");
    online = false;
    expect((await get("server.json")).kind).toBe("missing");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
