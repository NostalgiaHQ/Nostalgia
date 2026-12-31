// The characters of OpenArena on its site, with whose they are: the pictures the play page has
// (apps/play/src/openarena/art), at addresses that never change, since the Worker and the page's script write them.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { APIRoute } from "astro";
import { FIGHTERS } from "../../lib/fighter";

const FOLDER = join(process.cwd(), "..", "play", "src", "openarena", "art");
const FILES = [...Object.values(FIGHTERS), "faces"].map((name) => `${name}.webp`);

export const getStaticPaths = () => [...FILES, "CREDITS.txt"].map((file) => ({ params: { file } }));

export const GET: APIRoute = async ({ params }) => {
  const file = params.file!;
  const type = file.endsWith(".webp") ? "image/webp" : "text/plain; charset=utf-8";
  return new Response(new Uint8Array(await readFile(join(FOLDER, file))), { headers: { "Content-Type": type } });
};
