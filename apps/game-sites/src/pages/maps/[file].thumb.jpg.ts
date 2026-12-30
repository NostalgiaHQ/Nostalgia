// The maps' small pictures, from the main site's own.
import { readFile } from "node:fs/promises";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { APIRoute } from "astro";

const FOLDER = join(process.cwd(), "..", "site", "public", "maps");
const END = ".thumb.jpg";

export const getStaticPaths = () =>
  readdirSync(FOLDER)
    .filter((name) => name.endsWith(END))
    .map((name) => ({ params: { file: name.slice(0, -END.length) } }));

export const GET: APIRoute = async ({ params }) =>
  new Response(new Uint8Array(await readFile(join(FOLDER, params.file + END))), {
    headers: { "Content-Type": "image/jpeg" },
  });
