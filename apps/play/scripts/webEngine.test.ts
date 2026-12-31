import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ET_WEB_ENGINE } from "./et";
import { QUAKE3_WEB_ENGINE } from "./quake3";
import {
  checkEngine,
  copyEngine,
  engineFiles,
  licenceFile,
  licenceText,
  pinnedEngine,
  type WebEngine,
} from "./webEngine";

const temp = (name: string) => mkdtempSync(join(tmpdir(), `nostalgia-web-engine-${name}-`));
const folder = (engine: WebEngine, script: string, files: readonly string[] = engineFiles(engine)) => {
  const at = temp("build");
  for (const file of files) writeFileSync(join(at, file), file.endsWith(".js") ? script : "wasm");
  return at;
};
/** The same engine as an unknown release has it. */
const released = (engine: WebEngine, files: WebEngine["pin"]["files"] = {}): WebEngine => ({
  ...engine,
  pin: { release: "engine-x", files },
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe.each([QUAKE3_WEB_ENGINE, ET_WEB_ENGINE])("the browser build of $name", (engine) => {
  it("has to have every hook of the page's, in both its files", () => {
    const all = engine.hooks.join(" ");
    expect(() => checkEngine(engine, folder(engine, all))).not.toThrow();
    for (const hook of engine.hooks)
      expect(() => checkEngine(engine, folder(engine, all.replaceAll(hook, "")))).toThrow(
        `has no ${hook}. Pin a newer`,
      );
    const [script, wasm] = engineFiles(engine);
    expect(() => checkEngine(engine, folder(engine, all, [script]))).toThrow(`has no ${wasm}`);
  });

  it("is in the release the server pins", () => {
    expect(Object.keys(engine.pin.files)).toContain(`${engine.archive}.tar.gz`);
  });

  it("goes out with its licences and the address of the source it was built from", () => {
    const text = licenceText(engine, ["GNU GENERAL PUBLIC LICENSE", "Of others"]);
    expect(text).toContain(`https://github.com/${engine.repository}/tree/${engine.pin.release}\n`);
    expect(text).toMatch(/GNU GENERAL PUBLIC LICENSE\n\nOf others$/);
  });
});

describe("the engine beside a page", () => {
  it("is a build of the developer's own where the variable names one, without a licence it doesn't have", async () => {
    const out = temp("out");
    const build = folder(ET_WEB_ENGINE, ET_WEB_ENGINE.hooks.join(" "));
    vi.stubEnv(ET_WEB_ENGINE.env, build);
    await copyEngine(ET_WEB_ENGINE, "/nowhere", out);
    expect(readdirSync(out).toSorted()).toEqual(["etjs.js", "etjs.wasm"]);
    for (const name of ET_WEB_ENGINE.licences) writeFileSync(join(build, name), `The words of ${name}`);
    await copyEngine(ET_WEB_ENGINE, "/nowhere", out);
    const text = readFileSync(join(out, licenceFile(ET_WEB_ENGINE)), "utf8");
    expect(text).toMatch(/The words of COPYING\.txt\n\nThe words of THIRD-PARTY\.txt$/);
  });

  it("isn't downloaded from a release that has none", async () => {
    const cache = temp("cache");
    await expect(pinnedEngine(released(ET_WEB_ENGINE), cache)).rejects.toThrow(/names no etlegacy-web\.tar\.gz/);
    expect(readdirSync(cache)).toEqual([]);
  });

  // A tar in front of the system's that, as Git's on Windows does, takes what is before a colon for a computer's name.
  it.skipIf(process.platform === "win32")("unpacks with a tar that reads D: as another computer", async () => {
    const files = engineFiles(QUAKE3_WEB_ENGINE);
    const work = temp("tar");
    const [bin, cache] = [join(work, "bin"), join(work, "D:", "cache")];
    mkdirSync(bin);
    const path = process.env.PATH ?? "";
    writeFileSync(
      join(bin, "tar"),
      `#!/bin/sh\ncase "$2" in *:*) echo "Cannot connect" >&2; exit 128;; esac\nPATH='${path}' exec tar "$@"\n`,
      { mode: 0o755 },
    );
    execFileSync("tar", ["-czf", "engine.tar.gz", "-C", folder(QUAKE3_WEB_ENGINE, "script"), ...files], { cwd: work });
    const data = readFileSync(join(work, "engine.tar.gz"));
    const fetched = vi.fn(async () => new Response(data));
    vi.stubGlobal("fetch", fetched);
    vi.stubEnv("PATH", bin + delimiter + path);

    const file = { size: data.length, sha256: createHash("sha256").update(data).digest("hex") };
    const pinned = released(QUAKE3_WEB_ENGINE, { "ioquake3-web.tar.gz": file });
    const engine = await pinnedEngine(pinned, cache);
    expect(readdirSync(engine).toSorted()).toEqual([...files]);
    expect(readdirSync(cache)).toEqual(["ioquake3-web@engine-x"]);
    // The next build takes it from there.
    expect(await pinnedEngine(pinned, cache)).toBe(engine);
    expect(fetched).toHaveBeenCalledOnce();
  });
});
