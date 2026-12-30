// The three games' fonts and their licences (packages/theme/fonts), which the games' own sites and the play page in
// their costumes read at /fonts/.
import { readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// From the folder of the site being built: a built page's own path is elsewhere.
const FOLDER = join(process.cwd(), "..", "..", "packages", "theme", "fonts");

export const fontNames = (): string[] => readdirSync(FOLDER);

export async function fontFile(name: string): Promise<Response> {
  const type = name.endsWith(".woff2") ? "font/woff2" : "text/plain; charset=utf-8";
  return new Response(new Uint8Array(await readFile(join(FOLDER, name))), { headers: { "Content-Type": type } });
}
