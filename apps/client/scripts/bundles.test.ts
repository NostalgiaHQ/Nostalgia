import { tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import { build, type BuildOptions, type Metafile } from "esbuild";
import { beforeAll, describe, expect, it } from "vitest";
import { spareLanguages } from "../../play/scripts/languages";
import { ships } from "../../../scripts/server-release";
import { bundles } from "./bundles";

const repo = resolve(import.meta.dirname, "../../..");
let built: Metafile[];

beforeAll(async () => {
  const out = join(tmpdir(), "nostalgia-client");
  // What the build script itself takes from the site, such as the pictures' names, goes into the app too.
  const script: BuildOptions = {
    entryPoints: [join(import.meta.dirname, "build.ts")],
    bundle: true,
    platform: "node",
    format: "esm",
    packages: "external",
    outfile: join(out, "build.mjs"),
  };
  built = await Promise.all(
    [...bundles(out, out), script].map(
      async (options) => (await build({ ...options, absWorkingDir: repo, write: false, metafile: true })).metafile!,
    ),
  );
}, 60_000);

describe("the game client's scripts", () => {
  // A fix to a file a release doesn't count would never reach the players.
  it("are built only from files a release counts", () => {
    const files = [...new Set(built.flatMap(({ inputs }) => Object.keys(inputs)))]
      .map((file) => relative(repo, resolve(repo, file)).split(sep).join("/"))
      .filter((file) => !/(^|\/)node_modules\/|^\(|:/.test(file));
    expect(files.length).toBeGreaterThan(100);
    expect(files.filter((file) => !ships([file]))).toEqual([]);
  });

  it("have zod's errors in English only", () => {
    expect(built.flatMap(spareLanguages)).toEqual([]);
  });
});
