// Enemy Territory's page beside Counter-Strike's in the play folder: its files, with the browser build of ET: Legacy and
// the picture of its mode. Nostalgia Server serves the folder at an Enemy Territory server's play/
// (apps/server/src/games/et/play.ts), and sends the game's own files itself: none of them are here.
import { copyFileSync } from "node:fs";
import { join } from "node:path";
import {
  ET_ENGINE_PIN,
  ET_ENGINE_RELEASES,
  ET_ENGINE_REPOSITORY,
  etBackupFolder,
} from "../../server/src/games/et/engine-pin.ts";
import { et } from "../../server/src/games/et/game.ts";
import type { EngineModule, EngineOptions, HudHooks } from "../../web/lib/et/engine";
import { ART } from "../src/et/art";
import { copyPageFiles, pageHtml } from "./pageFiles";
import { copyEngine, type WebEngine } from "./webEngine";

/** The page's folder in the play folder. */
export const ET_PAGE = "et";

/** What the engine calls on the page. A new hook of the HUD's doesn't compile until it is here. */
const CALLED: Readonly<
  Record<keyof HudHooks | keyof Pick<EngineOptions, "netSend" | "netRecv" | "nextCommand" | "onState" | "onStop">, true>
> = {
  netSend: true,
  netRecv: true,
  nextCommand: true,
  onState: true,
  onStop: true,
  onHud: true,
  onMarks: true,
  onEvent: true,
  onConfig: true,
  onServerCommand: true,
  onMap: true,
};

/** What the page calls in the engine. */
const CALLS = [
  "FS",
  "ccall",
  "resumeMainLoop",
  "SDL2",
  "_Web_Key",
  "_Web_Mouse",
  "_Web_Resize",
  "_Web_OwnHud",
  "_Web_Send",
] as const satisfies readonly (keyof EngineModule | "_Web_Send")[];

export const ET_WEB_ENGINE: WebEngine = {
  name: "ET: Legacy",
  file: "etjs",
  archive: "etlegacy-web",
  // The page imports the script. An older build was one for a script tag.
  hooks: [
    "export default",
    ...Object.keys(CALLED).map((hook) => `Module.${hook}`),
    // As Emscripten writes what it gives the page.
    ...CALLS.map((name) => `Module["${name}"]`),
  ],
  licences: ["COPYING.txt", "THIRD-PARTY.txt"],
  pin: ET_ENGINE_PIN,
  repository: ET_ENGINE_REPOSITORY,
  releases: ET_ENGINE_RELEASES,
  backup: etBackupFolder(ET_ENGINE_PIN.release),
  env: "NOSTALGIA_ET_WEB_ENGINE",
  pinCommand: "pin:et-engine",
};

/** The licence of the page's letters (apps/web/components/et/letters.scss), whose files the bundle brings. */
const LETTERS_LICENCE = "cabin.LICENSE.txt";

/**
 * Copies the browser engine into `out`, beside the page that starts it, with its licence and that of the page's letters.
 * The desktop client, which has a page of its own, takes only this.
 */
export async function copyEtEngine(repo: string, out: string): Promise<void> {
  await copyEngine(ET_WEB_ENGINE, repo, out);
  copyFileSync(join(repo, "packages", "theme", "fonts", LETTERS_LICENCE), join(out, LETTERS_LICENCE));
}

/**
 * Copies what the page's bundle doesn't make into `out`: the page (`html`, or the one Nostalgia Server serves), what
 * copyEtEngine copies, and the mode's picture.
 */
export async function copyEtPage(repo: string, out: string, html = pageHtml(repo, "et")): Promise<void> {
  await copyEtEngine(repo, out);
  copyPageFiles(repo, out, { html, art: ART, modes: et.modes });
}
