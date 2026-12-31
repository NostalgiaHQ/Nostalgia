// Compiles a game's client to WebAssembly from its recipe: fetches the pinned sources and runs Emscripten's compiler.
import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { basename, join, relative } from "node:path";
import { promisify } from "node:util";

/** The engine's (xash3d-fwgs 1.2.1) own Emscripten: a library must match the program that loads it. */
export const EMSCRIPTEN = "4.0.17";

/** A repository at one commit. */
export type Checkout = { repository: string; revision: string };

/** One file to compile. */
export type Source = { path: string; flags: readonly string[] };

/** A mistake in one of the SDK's files that we put right: `find` is there once, and `put` takes its place. */
export type Fix = { path: string; find: string; put: string };

/** What a game's client is built from, and how. Pure: this file does the work. */
export type Recipe = {
  /** Its folder in .cache and in native/. */
  name: string;
  sdk: Checkout;
  /** What the SDK keeps in other repositories, by the folder it expects each in. */
  parts?: Readonly<Record<string, Checkout>>;
  fixes?: readonly Fix[];
  /** The folder the compiler runs in, in the SDK: what its #include paths start from. */
  folder: string;
  /** The SDK's sources to compile, out of all its files, with what each one needs beyond `flags`. */
  sources(files: readonly string[]): Source[];
  /** For every file; `options` is the SDK's mod_options.txt, `native` the folder of our own files. */
  flags(options: string, native: string): string[];
  link: readonly string[];
};

/** The switches the SDK's builds turn on (mod_options.txt), as the server's library has them. */
export const modOptions = (listed: string): string[] =>
  [...listed.matchAll(/^(\w+)=ON\b/gm)].map(([, name]) => `-D${name}`);

/** `text` with the fix in it, which it may have from the build before. */
export function fixed(text: string, { path, find, put }: Fix): string {
  if (text.includes(put)) return text;
  const parts = text.split(find);
  if (parts.length !== 2) throw new Error(`${path}: what we fix is there ${parts.length - 1} times, not once.`);
  return parts.join(put);
}

const run = promisify(execFile);

/** A commit is its contents' hash, so git checks what it fetched. */
function checkOut(folder: string, { repository, revision }: Checkout) {
  if (existsSync(join(folder, ".git"))) return;
  mkdirSync(folder, { recursive: true });
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", folder, ...args], { stdio: ["ignore", "ignore", "inherit"] });
  git("init", "--quiet");
  git("fetch", "--quiet", "--depth", "1", repository, revision);
  git("checkout", "--quiet", "FETCH_HEAD");
}

/** Emscripten's compilers, in .cache/emsdk or where EMSDK points. */
function compilers(repo: string): string {
  const tools = join(process.env.EMSDK ?? join(repo, ".cache", "emsdk"), "upstream", "emscripten");
  if (!existsSync(join(tools, "em++"))) throw new Error(`No Emscripten in ${tools}. See docs/DEVELOPMENT.md.`);
  const version = readFileSync(join(tools, "emscripten-version.txt"), "utf8").replaceAll('"', "").trim();
  if (version !== EMSCRIPTEN) throw new Error(`Emscripten ${version} in ${tools}; the engine needs ${EMSCRIPTEN}.`);
  return tools;
}

/** Builds the client into .cache/<name>-client and gives the file's path. */
export async function buildClient(repo: string, recipe: Recipe): Promise<string> {
  const tools = compilers(repo);
  const cache = join(repo, ".cache", `${recipe.name}-client`);
  const sdk = join(cache, `sdk-${recipe.sdk.revision.slice(0, 8)}`);
  const objects = join(cache, "objects");
  const output = join(cache, "client_emscripten_wasm32.wasm");
  checkOut(sdk, recipe.sdk);
  for (const [folder, part] of Object.entries(recipe.parts ?? {})) checkOut(join(sdk, folder), part);
  for (const fix of recipe.fixes ?? []) {
    const file = join(sdk, fix.path);
    writeFileSync(file, fixed(readFileSync(file, "utf8"), fix));
  }

  const files = readdirSync(sdk, { recursive: true, encoding: "utf8" }).map((file) => file.replaceAll("\\", "/"));
  const native = join(import.meta.dirname, "..", "native", recipe.name);
  const flags = recipe.flags(readFileSync(join(sdk, "mod_options.txt"), "utf8"), native);
  const own = readdirSync(native).filter((file) => file.endsWith(".cpp"));
  mkdirSync(objects, { recursive: true });

  // An object is named for all it is made from, so one whose source and flags are the same is not made again. The SDK's
  // own headers are part of its revision, which is in `sdk`.
  const headers = readdirSync(native)
    .filter((file) => file.endsWith(".h"))
    .map((file) => readFileSync(join(native, file), "utf8"));
  const cwd = join(sdk, recipe.folder);
  const nameOf = (source: string, extra: readonly string[]) => {
    const made = createHash("sha256").update(JSON.stringify([source, flags, extra, headers]));
    return `${basename(source)}-${made
      .update(readFileSync(join(cwd, source)))
      .digest("hex")
      .slice(0, 16)}.o`;
  };
  // Named from the folder the compiler runs in: some sources keep their own name (__FILE__), which must not depend on
  // where the repository is, or the build isn't the pinned one.
  const jobs = [
    ...recipe.sources(files).map(({ path, flags: extra }) => ({ source: relative(cwd, join(sdk, path)), extra })),
    ...own.sort().map((file) => ({ source: relative(cwd, join(native, file)), extra: ["-fno-access-control"] })),
  ].map((job) => ({ ...job, object: join(objects, nameOf(job.source, job.extra)) }));
  const kept = new Set(jobs.map((job) => basename(job.object)));
  for (const old of readdirSync(objects)) if (!kept.has(old)) rmSync(join(objects, old));
  const waiting = jobs.filter((job) => !existsSync(job.object));
  await Promise.all(
    Array.from({ length: Math.min(4, availableParallelism()) }, async () => {
      for (let job = waiting.shift(); job; job = waiting.shift()) {
        const compiler = join(tools, job.source.endsWith(".c") ? "emcc" : "em++");
        // Named once it is whole, so a stopped build leaves no half of one.
        const part = `${job.object}.part`;
        await run(compiler, ["-c", job.source, "-o", part, ...flags, ...job.extra], { cwd });
        renameSync(part, job.object);
      }
    }),
  );
  await run(join(tools, "em++"), [...jobs.map((job) => job.object), "-o", output, ...recipe.link], { cwd });
  return output;
}
