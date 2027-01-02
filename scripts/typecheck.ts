// The type checks of every workspace, these scripts and the two apps with a lockfile of their own, side by side: four at a
// time in CI, whose machines have four cores, and two on a developer's computer. Each one's output comes whole, as it ends.
//   npm run typecheck
import { spawn } from "node:child_process";
import { existsSync, globSync, readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
type Manifest = { workspaces?: string[]; scripts?: Record<string, string> };
const manifest = (folder: string) => JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as Manifest;

/** The folders under `root` whose package has a type check: the workspaces, and the apps outside them. */
export const checked = (root: string): string[] =>
  [
    ...new Set([
      ...(manifest(root).workspaces ?? []).flatMap((pattern) => globSync(pattern, { cwd: root })),
      "apps/server",
      "apps/client",
    ]),
  ]
    .map((folder) => folder.replaceAll("\\", "/"))
    .filter(
      (folder) => existsSync(join(root, folder, "package.json")) && manifest(join(root, folder)).scripts?.typecheck,
    )
    .sort();

/** Runs `check` on every part, at most `limit` at a time, and gives back those that failed. All run, whatever fails. */
export async function failing<T>(
  parts: readonly T[],
  limit: number,
  check: (part: T) => Promise<boolean>,
): Promise<T[]> {
  const left = [...parts];
  const failed: T[] = [];
  const work = async () => {
    for (let part = left.shift(); part !== undefined; part = left.shift()) if (!(await check(part))) failed.push(part);
  };
  await Promise.all(Array.from({ length: limit }, work));
  return failed;
}

/** One type check, in a folder or of these scripts: whether it passed. */
function run(part: string): Promise<boolean> {
  const started = Date.now();
  const command = part === "scripts" ? "npx tsc -p scripts" : `npm run typecheck --prefix ${part}`;
  return new Promise((done) => {
    // A shell finds npm on Windows too, where it is a .cmd file. The parts are folders of this repository.
    const child = spawn(command, { cwd: ROOT, shell: true });
    const output: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => output.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => output.push(chunk));
    child.on("close", (code) => {
      console.log(`${code === 0 ? "ok    " : "FAILED"} ${part} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
      if (code !== 0) console.log(Buffer.concat(output).toString("utf8"));
      done(code === 0);
    });
  });
}

if (import.meta.main) {
  const limit = Math.min(process.env.CI ? 4 : 2, availableParallelism());
  const failed = await failing([...checked(ROOT), "scripts"], limit, run);
  if (failed.length) {
    console.error(`The type check failed in ${failed.join(", ")}.`);
    process.exitCode = 1;
  }
}
