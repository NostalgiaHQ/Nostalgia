// OpenArena's page beside Quake III Arena's in the play folder: its files, with the same browser build of ioquake3, the
// pictures of its modes and of its characters. Nostalgia Server serves the folder at an OpenArena server's play/
// (apps/server/src/games/openarena/play.ts).
import { copyFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { openarena } from "../../server/src/games/openarena/game.ts";
import { ART } from "../src/openarena/art";
import { copyPageFiles, pageHtml } from "./pageFiles";
import { copyQuake3Engine } from "./quake3";

/** The page's folder in the play folder. */
export const OPENARENA_PAGE = "openarena";

/** Where the characters' pictures are, with whose they are. */
export const characterArt = (repo: string): string => join(repo, "apps", "play", "src", "openarena", "art");

/** Copies what the page's bundle doesn't make into `out`: the page, the engine with its licence, and the pictures. */
export async function copyOpenArenaPage(
  repo: string,
  out: string,
  html = pageHtml(repo, OPENARENA_PAGE),
): Promise<void> {
  await copyQuake3Engine(repo, out);
  copyPageFiles(repo, out, { html, art: ART, modes: openarena.modes });
  const art = characterArt(repo);
  for (const file of readdirSync(art)) copyFileSync(join(art, file), join(out, ART, file));
}
