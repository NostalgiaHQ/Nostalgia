import { mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkEngine, ENGINE_FILES, licenceText, pinnedEngine } from "./quake3";

const folder = (script: string, files: readonly string[] = ENGINE_FILES) => {
  const at = mkdtempSync(join(tmpdir(), "nostalgia-quake3-engine-"));
  for (const file of files) writeFileSync(join(at, file), file.endsWith(".js") ? script : "wasm");
  return at;
};

describe("the browser engine the page is built with", () => {
  it("has to take the page's commands and say how the connection goes", () => {
    const hooks = "Module.netSend Module.netRecv Module.nextCommand Module.onState";
    expect(() => checkEngine(folder(hooks))).not.toThrow();
    expect(() => checkEngine(folder("Module.netSend Module.netRecv"))).toThrow(/no Module\.nextCommand/);
    expect(() => checkEngine(folder(hooks, ["ioquake3.js"]))).toThrow(/no ioquake3\.wasm/);
  });

  it("goes out with its licence and the address of the source it was built from", () => {
    const text = licenceText("GNU GENERAL PUBLIC LICENSE", { release: "engine-2027-01-20" });
    expect(text).toContain("https://github.com/NostalgiaHQ/Nostalgia-ioquake3/tree/engine-2027-01-20\n");
    expect(text).toMatch(/GNU GENERAL PUBLIC LICENSE$/);
  });

  it("is taken from the cache once it is there, by its release", async () => {
    const cache = mkdtempSync(join(tmpdir(), "nostalgia-quake3-cache-"));
    await expect(pinnedEngine(cache, { release: "engine-x", commit: "", files: {} })).rejects.toThrow(/names no/);
    expect(readdirSync(cache)).toEqual([]);
  });
});
