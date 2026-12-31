// The browser build of a game's engine, for the games whose engine is a fork of ours (quake3.ts, et.ts): taken from the
// release of the fork that Nostalgia Server pins, checked, and put beside the page that starts it, with its licence.
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import type { PinnedRelease } from "../../server/src/games/pinned-engine.ts";
import { backupUrl, downloadFirst, pinnedCheck } from "../../server/src/main/backup.ts";

export type WebEngine = {
  /** The program's name, for people. */
  name: string;
  /** Its files' name: `<file>.js` and `<file>.wasm`, which the page asks for beside itself. */
  file: string;
  /** The release's archive with them, `<archive>.tar.gz`. */
  archive: string;
  /** What the engine calls on the page, or the page in it. A name for each, as it stands in the engine's script. */
  hooks: readonly string[];
  /** The licences in the archive, the engine's own first. */
  licences: readonly string[];
  pin: PinnedRelease;
  /** The fork, as `owner/name` on GitHub, the address of its releases and the release's folder in the backup. */
  repository: string;
  releases: string;
  backup: string;
  /** The variable that names a folder with a build to use instead of the pinned one, for development. */
  env: string;
  /** The script in apps/server that pins a newer release. */
  pinCommand: string;
};

export const engineFiles = ({ file }: Pick<WebEngine, "file">): readonly [script: string, wasm: string] => [
  `${file}.js`,
  `${file}.wasm`,
];

/**
 * Checks that the build in `folder` has every hook. Without one the page would wait for ever, or have a HUD that never
 * shows, so a page with such an engine must not come out.
 */
export function checkEngine(engine: WebEngine, folder: string): void {
  const files = engineFiles(engine);
  for (const file of files) if (!existsSync(join(folder, file))) throw Error(`${folder} has no ${file}.`);
  const script = readFileSync(join(folder, files[0]), "utf8");
  for (const hook of engine.hooks)
    if (!script.includes(hook))
      throw Error(
        `The browser build of ${engine.name} in ${folder} has no ${hook}. Pin a newer engine release ` +
          `(npm run ${engine.pinCommand} --prefix apps/server), or name a build in ${engine.env}.`,
      );
}

/** The pinned build's folder in `cache`, downloaded and checked the first time. */
export async function pinnedEngine(engine: WebEngine, cache: string): Promise<string> {
  const { archive, pin, releases, backup } = engine;
  const folder = join(cache, `${archive}@${pin.release}`);
  if (existsSync(folder)) return folder;
  const packed = `${archive}.tar.gz`;
  const file = pin.files[packed];
  if (!file) throw Error(`The engine pin names no ${packed}.`);
  const urls = [`${releases}/${pin.release}/${packed}`, backupUrl(backup, packed)];
  const data = await downloadFirst(packed, urls, pinnedCheck(file));
  mkdirSync(cache, { recursive: true });
  // Unpacked beside the folder and moved, so that one cut short is never taken for whole.
  const temp = mkdtempSync(join(cache, `${archive}-`));
  try {
    writeFileSync(join(temp, packed), data);
    const files = join(temp, "files");
    mkdirSync(files);
    // Named from inside the folder: Git's tar on Windows takes the D: of a whole path for another computer's name.
    execFileSync("tar", ["-xf", `../${packed}`], { cwd: files });
    try {
      renameSync(files, folder);
    } catch (error) {
      // The other page's build, running at the same time, put the same files there first.
      if (!existsSync(folder)) throw error;
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  return folder;
}

/** The engine's licence beside it. */
export const licenceFile = ({ file }: Pick<WebEngine, "file">): string => `${file}.LICENSE.txt`;

/** What licenceFile says: where the source code is, as the licence asks of whoever passes the engine on, and `texts`. */
export function licenceText(engine: WebEngine, texts: readonly string[]): string {
  const [script, wasm] = engineFiles(engine);
  const others = texts.length > 1 ? ".\nThe licences of what others wrote in it come after that" : "";
  return `${script} and ${wasm} are ${engine.name}, a free program under the GNU General Public License below${others}.
Their source code: https://github.com/${engine.repository}/tree/${engine.pin.release}

${texts.join("\n\n")}`;
}

/** Copies the engine and its licence into `out`, beside the page that starts it. */
export async function copyEngine(engine: WebEngine, repo: string, out: string): Promise<void> {
  const folder = process.env[engine.env] || (await pinnedEngine(engine, join(repo, ".cache", "vendor")));
  checkEngine(engine, folder);
  for (const file of engineFiles(engine)) copyFileSync(join(folder, file), join(out, file));
  // A build of one's own has none, and isn't passed on.
  const texts = engine.licences.map((name) => join(folder, name)).filter((path) => existsSync(path));
  if (texts.length)
    writeFileSync(
      join(out, licenceFile(engine)),
      licenceText(
        engine,
        texts.map((path) => readFileSync(path, "utf8")),
      ),
    );
}
