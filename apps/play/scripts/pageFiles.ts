// What the bundle of a game's own page (page.ts) doesn't make: the page itself, and the pictures of the game's modes.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "./page";

/** The page Nostalgia Server serves, from its folder in src. */
export const pageHtml = (repo: string, page: Page): string =>
  readFileSync(join(repo, "apps", "play", "src", page, "index.html"), "utf8");

type PageFiles = {
  html: string;
  /** The pictures' folder beside the page. */
  art: string;
  modes: readonly { picture: string | null }[];
};

/** Writes the page and its modes' pictures, which are Nostalgia Server's own, into `out`. */
export function copyPageFiles(repo: string, out: string, { html, art, modes }: PageFiles): void {
  writeFileSync(join(out, "index.html"), html);
  const from = join(repo, "apps", "server", "src", "assets", "art");
  mkdirSync(join(out, art), { recursive: true });
  for (const { picture } of modes)
    if (picture) copyFileSync(join(from, `${picture}.webp`), join(out, art, `${picture}.webp`));
}
