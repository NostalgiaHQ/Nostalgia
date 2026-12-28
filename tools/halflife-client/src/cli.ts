// Builds Half-Life's client into .cache/halflife-client and says what to pin (packages/content/src/client.ts). A build
// that is the pinned one also goes where the pages' builds look for it, so they work before its release is published.
// Needs Emscripten (EMSCRIPTEN in sources.ts) in .cache/emsdk or where EMSDK points: see docs/DEVELOPMENT.md.
import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { availableParallelism } from "node:os";
import { basename, dirname, join } from "node:path";
import { promisify } from "node:util";
import { HALFLIFE_CLIENT, halfLifeFolder, pinMismatch } from "@nostalgia/content/node";
import { clientSources, compileFlags, EMSCRIPTEN, linkFlags, modOptions, SDK } from "./sources";

const repo = join(import.meta.dirname, "..", "..", "..");
const cache = join(repo, ".cache", "halflife-client");
const sdk = join(cache, `sdk-${SDK.revision.slice(0, 8)}`);
const objects = join(cache, "objects");
const output = join(cache, "client_emscripten_wasm32.wasm");

const tools = join(process.env.EMSDK ?? join(repo, ".cache", "emsdk"), "upstream", "emscripten");
if (!existsSync(join(tools, "em++"))) throw new Error(`No Emscripten in ${tools}. See docs/DEVELOPMENT.md.`);
const version = readFileSync(join(tools, "emscripten-version.txt"), "utf8").replaceAll('"', "").trim();
if (version !== EMSCRIPTEN) throw new Error(`Emscripten ${version} in ${tools}; the engine needs ${EMSCRIPTEN}.`);

// A commit is its contents' hash, so git checks what it fetched.
if (!existsSync(join(sdk, "cl_dll"))) {
  mkdirSync(sdk, { recursive: true });
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", sdk, ...args], { stdio: ["ignore", "ignore", "inherit"] });
  git("init", "--quiet");
  git("fetch", "--quiet", "--depth", "1", SDK.repository, SDK.revision);
  git("checkout", "--quiet", "FETCH_HEAD");
}

const files = readdirSync(sdk, { recursive: true, encoding: "utf8" }).map((file) => file.replaceAll("\\", "/"));
const flags = compileFlags(modOptions(readFileSync(join(sdk, "mod_options.txt"), "utf8")));
const native = join(import.meta.dirname, "..", "native");
const own = readdirSync(native).filter((file) => file.endsWith(".cpp"));
rmSync(objects, { recursive: true, force: true });
mkdirSync(objects, { recursive: true });

const run = promisify(execFile);
const jobs = [
  ...clientSources(files).map((source) => ({ source, extra: [] as string[] })),
  ...own.sort().map((file) => ({ source: join(native, file), extra: ["-fno-access-control"] })),
].map((job, i) => ({ ...job, object: join(objects, `${i}-${basename(job.source)}.o`) }));
const waiting = [...jobs];
await Promise.all(
  Array.from({ length: Math.min(4, availableParallelism()) }, async () => {
    for (let job = waiting.shift(); job; job = waiting.shift()) {
      const compiler = join(tools, job.source.endsWith(".c") ? "emcc" : "em++");
      await run(compiler, ["-c", job.source, "-o", job.object, ...flags, ...job.extra], { cwd: sdk });
    }
  }),
);
await run(join(tools, "em++"), [...jobs.map((job) => job.object), "-o", output, ...linkFlags()], { cwd: sdk });

const built = readFileSync(output);
console.log(`${output}\nsize: ${built.length},\nsha256: "${createHash("sha256").update(built).digest("hex")}",`);

const changed = pinMismatch(HALFLIFE_CLIENT, built);
if (changed) console.log(`Not the pinned client. ${changed}`);
else {
  const kept = join(halfLifeFolder(join(repo, ".cache", "vendor")), HALFLIFE_CLIENT.path);
  mkdirSync(dirname(kept), { recursive: true });
  copyFileSync(output, kept);
  console.log("The pinned client.");
}
