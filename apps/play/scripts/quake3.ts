// Quake III Arena's page beside Counter-Strike's in the play folder: its files, with the browser build of ioquake3 and
// the pictures of its modes. Nostalgia Server serves the folder at a Quake III Arena server's play/
// (apps/server/src/games/quake3/play.ts).
import {
  QUAKE3_ENGINE_PIN,
  QUAKE3_ENGINE_RELEASES,
  QUAKE3_ENGINE_REPOSITORY,
  quake3BackupFolder,
} from "../../server/src/games/quake3/engine-pin.ts";
import { quake3 } from "../../server/src/games/quake3/game.ts";
import { ART } from "../src/quake3/art";
import { copyPageFiles, pageHtml } from "./pageFiles";
import { copyEngine, type WebEngine } from "./webEngine";

/** The page's folder in the play folder. */
export const QUAKE3_PAGE = "quake3";

export const QUAKE3_WEB_ENGINE: WebEngine = {
  name: "ioquake3",
  file: "ioquake3",
  archive: "ioquake3-web",
  // The link and the commands, then what our HUD shows.
  hooks: ["nextCommand", "onState", "netSend", "netRecv", "onSnap", "onEvent", "onConfig", "onServerCommand"].map(
    (hook) => `Module.${hook}`,
  ),
  licences: ["COPYING.txt"],
  pin: QUAKE3_ENGINE_PIN,
  repository: QUAKE3_ENGINE_REPOSITORY,
  releases: QUAKE3_ENGINE_RELEASES,
  backup: quake3BackupFolder(QUAKE3_ENGINE_PIN.release),
  env: "NOSTALGIA_QUAKE3_WEB_ENGINE",
  pinCommand: "pin:quake3-engine",
};

/** Copies the browser engine and its licence into `out`, beside the page that starts it. */
export const copyQuake3Engine = (repo: string, out: string): Promise<void> => copyEngine(QUAKE3_WEB_ENGINE, repo, out);

/**
 * Copies what the page's bundle doesn't make into `out`: the page (`html`, or the one Nostalgia Server serves), the engine
 * with its licence, and the modes' pictures.
 */
export async function copyQuake3Page(repo: string, out: string, html = pageHtml(repo, "quake3")): Promise<void> {
  await copyQuake3Engine(repo, out);
  copyPageFiles(repo, out, { html, art: ART, modes: quake3.modes });
}
