// Quake III Arena's page beside Counter-Strike's in the play folder: its files, with the browser build of ioquake3 and
// the pictures of its modes. Nostalgia Server serves the folder at a Quake III Arena server's play/
// (apps/server/src/games/quake3/play.ts).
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
import { dirname, join } from "node:path";
import {
  QUAKE3_ENGINE_PIN,
  QUAKE3_ENGINE_RELEASES,
  QUAKE3_ENGINE_REPOSITORY,
  quake3BackupFolder,
  type Quake3EnginePin,
} from "../../server/src/games/quake3/engine-pin.ts";
import { quake3 } from "../../server/src/games/quake3/game.ts";
import { backupUrl, downloadFirst, pinnedCheck } from "../../server/src/main/backup.ts";
import { ART } from "../src/quake3/art";

/** The page's folder in the play folder. */
export const QUAKE3_PAGE = "quake3";
/** The engine's files, which the page asks for beside itself. */
export const ENGINE_FILES = ["ioquake3.js", "ioquake3.wasm"] as const;
const ARCHIVE = "ioquake3-web.tar.gz";
/** A folder with a build of the browser engine to use instead of the pinned one, for development. */
export const ENGINE_ENV = "NOSTALGIA_QUAKE3_WEB_ENGINE";

/** What the engine calls on the page: the link and the commands, then what our HUD shows. */
const HOOKS = ["nextCommand", "onState", "netSend", "netRecv", "onSnap", "onEvent", "onConfig", "onServerCommand"];

/**
 * Checks that the engine in `folder` takes the page's commands, tells it how the connection goes and gives its HUD the
 * match. Without that the page would wait for ever, or have a HUD that never shows, so a build with such an engine must
 * not come out.
 */
export function checkEngine(folder: string): void {
  for (const file of ENGINE_FILES) if (!existsSync(join(folder, file))) throw Error(`${folder} has no ${file}.`);
  const script = readFileSync(join(folder, ENGINE_FILES[0]), "utf8");
  for (const hook of HOOKS)
    if (!script.includes(hook))
      throw Error(
        `The browser build of ioquake3 in ${folder} has no Module.${hook}. Pin a newer engine release ` +
          `(npm run pin:quake3-engine --prefix apps/server), or name a build in ${ENGINE_ENV}.`,
      );
}

/** The pinned browser engine's folder in `cache`, downloaded and checked the first time. */
export async function pinnedEngine(cache: string, pin: Quake3EnginePin = QUAKE3_ENGINE_PIN): Promise<string> {
  const folder = join(cache, `ioquake3-web@${pin.release}`);
  if (existsSync(folder)) return folder;
  const file = pin.files[ARCHIVE];
  if (!file) throw Error(`The engine pin names no ${ARCHIVE}.`);
  const urls = [
    `${QUAKE3_ENGINE_RELEASES}/${pin.release}/${ARCHIVE}`,
    backupUrl(quake3BackupFolder(pin.release), ARCHIVE),
  ];
  const data = await downloadFirst(ARCHIVE, urls, pinnedCheck(file));
  mkdirSync(cache, { recursive: true });
  // Unpacked beside the folder and moved, so that one cut short is never taken for whole.
  const temp = mkdtempSync(join(cache, "ioquake3-web-"));
  try {
    writeFileSync(join(temp, ARCHIVE), data);
    const files = join(temp, "files");
    mkdirSync(files);
    // Named from inside the folder: Git's tar on Windows takes the D: of a whole path for another computer's name.
    execFileSync("tar", ["-xf", `../${ARCHIVE}`], { cwd: files });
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

/** The engine's licence beside it, with where its source code is, as the licence asks of whoever passes it on. */
export const LICENCE_FILE = "ioquake3.LICENSE.txt";

/** What LICENCE_FILE says, from the GNU GPL's text (`licence`) and the release the engine is from. */
export const licenceText = (licence: string, { release }: Pick<Quake3EnginePin, "release">): string =>
  `ioquake3.js and ioquake3.wasm are ioquake3, a free program under the GNU General Public License below.
Their source code: https://github.com/${QUAKE3_ENGINE_REPOSITORY}/tree/${release}

${licence}`;

/** Copies the browser engine and its licence into `out`, beside the page that starts it. */
export async function copyQuake3Engine(repo: string, out: string): Promise<void> {
  const engine = process.env[ENGINE_ENV] || (await pinnedEngine(join(repo, ".cache", "vendor")));
  checkEngine(engine);
  for (const file of ENGINE_FILES) copyFileSync(join(engine, file), join(out, file));
  // A build of one's own has none, and isn't passed on.
  const licence = join(engine, "COPYING.txt");
  if (existsSync(licence))
    writeFileSync(join(out, LICENCE_FILE), licenceText(readFileSync(licence, "utf8"), QUAKE3_ENGINE_PIN));
}

/**
 * Copies what the page's bundle doesn't make into `out`: the page (`html`, or the one Nostalgia Server serves), the engine
 * with its licence, and the modes' pictures.
 */
export async function copyQuake3Page(
  repo: string,
  out: string,
  html = readFileSync(join(repo, "apps", "play", "src", "quake3", "index.html"), "utf8"),
): Promise<void> {
  await copyQuake3Engine(repo, out);
  writeFileSync(join(out, "index.html"), html);
  for (const { picture } of quake3.modes) {
    if (!picture) continue;
    const target = join(out, ART, `${picture}.webp`);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(repo, "apps", "server", "src", "assets", "art", `${picture}.webp`), target);
  }
}
