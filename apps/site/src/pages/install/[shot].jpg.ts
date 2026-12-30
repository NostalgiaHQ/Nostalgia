// The pictures a browser shows in its window for installing the site as an app (site.webmanifest), which takes JPEG and
// PNG only: Nostalgia Server's control page, from the site's own pictures of it.
import { join } from "node:path";
import type { APIRoute } from "astro";
import sharp from "sharp";

// From the site's own folder, where its build runs: a built page's own path is elsewhere.
const FOLDER = join(process.cwd(), "src", "assets", "shots", "control");

export const getStaticPaths = () => ["server", "maps"].map((shot) => ({ params: { shot } }));

export const GET: APIRoute = async ({ params }) => {
  const picture = await sharp(join(FOLDER, `${params.shot}.webp`))
    .resize(1280, 800)
    .jpeg({ quality: 80 })
    .toBuffer();
  return new Response(new Uint8Array(picture), { headers: { "Content-Type": "image/jpeg" } });
};
