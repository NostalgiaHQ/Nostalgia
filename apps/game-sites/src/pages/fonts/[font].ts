// The three looks' fonts and their licences (packages/theme/fonts), served from the sites themselves.
import { readFile } from "node:fs/promises";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { APIRoute } from "astro";

const FOLDER = join(process.cwd(), "..", "..", "packages", "theme", "fonts");

export const getStaticPaths = () => readdirSync(FOLDER).map((font) => ({ params: { font } }));

export const GET: APIRoute = async ({ params }) => {
  const type = params.font!.endsWith(".woff2") ? "font/woff2" : "text/plain; charset=utf-8";
  return new Response(new Uint8Array(await readFile(join(FOLDER, params.font!))), {
    headers: { "Content-Type": type },
  });
};
