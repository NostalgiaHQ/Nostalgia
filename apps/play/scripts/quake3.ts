// Quake III Arena's page beside Counter-Strike's in the play folder: its files, with the browser build of ioquake3 and
// the pictures of its modes. Frag16 Server serves the folder at a Quake III Arena server's play/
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
export const ENGINE_ENV = "FRAG16_QUAKE3_WEB_ENGINE";

/**
 * Checks that the engine in `folder` takes the page's commands and tells it how the connection goes. Without that the
 * page would wait for ever, so a build with such an engine must not come out.
 */
export function checkEngine(folder: string): void {
  for (const file of ENGINE_FILES) if (!existsSync(join(folder, file))) throw Error(`${folder} has no ${file}.`);
  const script = readFileSync(join(folder, ENGINE_FILES[0]), "utf8");
  for (const hook of ["nextCommand", "onState", "netSend", "netRecv"])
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
    execFileSync("tar", ["-xf", join(temp, ARCHIVE), "-C", files]);
    renameSync(files, folder);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  return folder;
}

/** Copies what the page's bundle doesn't make into `out`: the page, the engine and the modes' pictures. */
export async function copyQuake3Page(repo: string, out: string): Promise<void> {
  const engine = process.env[ENGINE_ENV] || (await pinnedEngine(join(repo, ".cache", "vendor")));
  checkEngine(engine);
  for (const file of ENGINE_FILES) copyFileSync(join(engine, file), join(out, file));
  copyFileSync(join(repo, "apps", "play", "src", "quake3", "index.html"), join(out, "index.html"));
  for (const { picture } of quake3.modes) {
    if (!picture) continue;
    const target = join(out, ART, `${picture}.webp`);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(repo, "apps", "server", "src", "assets", "art", `${picture}.webp`), target);
  }
}
