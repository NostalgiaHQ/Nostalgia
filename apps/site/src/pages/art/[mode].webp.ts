// The modes' small square pictures at addresses that never change (/art/zombie.webp): the Worker writes them into the
// server lists it puts in the pages, and can't know a built file's hashed name.
import { join } from "node:path";
import type { APIRoute } from "astro";
import sharp from "sharp";
import { ART_NAMES, THUMB_SIZE } from "../../lib/games";

// From the site's own folder, where its build runs: a built page's own path is elsewhere.
const FOLDER = join(process.cwd(), "..", "server", "src", "assets", "art");

export const getStaticPaths = () => ART_NAMES.map((mode) => ({ params: { mode } }));

export const GET: APIRoute = async ({ params }) => {
  const picture = await sharp(join(FOLDER, `${params.mode}.webp`))
    .resize(THUMB_SIZE, THUMB_SIZE, { fit: "cover", position: "attention" })
    .webp({ quality: 72 })
    .toBuffer();
  return new Response(new Uint8Array(picture), { headers: { "Content-Type": "image/webp" } });
};
