import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { JOINS } from "@nostalgia/protocol/joins";
import { afterEach, describe, expect, it, vi } from "vitest";
import { checkEngine, ENGINE_FILES, licenceText, pinnedEngine, QUAKE3_PAGE } from "./quake3";

const folder = (script: string, files: readonly string[] = ENGINE_FILES) => {
  const at = mkdtempSync(join(tmpdir(), "nostalgia-quake3-engine-"));
  for (const file of files) writeFileSync(join(at, file), file.endsWith(".js") ? script : "wasm");
  return at;
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("puts the page in the folder the site's links to Quake III Arena servers name", () => {
  expect(JOINS.quake3.page).toBe(`${QUAKE3_PAGE}/`);
});

describe("the browser engine the page is built with", () => {
  it("has to take the page's commands, say how the connection goes and give the HUD the match", () => {
    const link = "Module.netSend Module.netRecv Module.nextCommand Module.onState";
    const hooks = `${link} Module.onSnap Module.onEvent Module.onConfig Module.onServerCommand`;
    expect(() => checkEngine(folder(hooks))).not.toThrow();
    expect(() => checkEngine(folder("Module.netSend Module.netRecv"))).toThrow(/no Module\.nextCommand/);
    expect(() => checkEngine(folder(link))).toThrow(/no Module\.onSnap/);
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

  // A tar in front of the system's that, as Git's on Windows does, takes what is before a colon for a computer's name.
  it.skipIf(process.platform === "win32")("unpacks with a tar that reads D: as another computer", async () => {
    const work = mkdtempSync(join(tmpdir(), "nostalgia-quake3-tar-"));
    const [bin, cache] = [join(work, "bin"), join(work, "D:", "cache")];
    mkdirSync(bin);
    const path = process.env.PATH ?? "";
    writeFileSync(
      join(bin, "tar"),
      `#!/bin/sh\ncase "$2" in *:*) echo "Cannot connect" >&2; exit 128;; esac\nPATH='${path}' exec tar "$@"\n`,
      { mode: 0o755 },
    );
    execFileSync("tar", ["-czf", "engine.tar.gz", "-C", folder("script"), ...ENGINE_FILES], { cwd: work });
    const data = readFileSync(join(work, "engine.tar.gz"));
    vi.stubGlobal("fetch", async () => new Response(data));
    vi.stubEnv("PATH", bin + delimiter + path);

    const file = { size: data.length, sha256: createHash("sha256").update(data).digest("hex") };
    const engine = await pinnedEngine(cache, {
      release: "engine-x",
      commit: "",
      files: { "ioquake3-web.tar.gz": file },
    });
    expect(readdirSync(engine).toSorted()).toEqual([...ENGINE_FILES]);
    expect(readdirSync(cache)).toEqual(["ioquake3-web@engine-x"]);
  });
});
