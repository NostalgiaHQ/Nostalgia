// The modes' pictures at addresses that never change, since the Worker and the page's script write them: each as the
// scene behind the page (/art/zombie.webp), for frag16.com's cards (/art/zombie.card.webp) and small, for the strip under
// the list (/art/zombie.small.webp).
import { join } from "node:path";
import { ART_NAMES } from "@nostalgia/site/src/lib/games";
import type { APIRoute } from "astro";
import sharp from "sharp";

const FOLDER = join(process.cwd(), "..", "server", "src", "assets", "art");
const SIZES = { "": { width: 1600 }, ".card": { width: 600, height: 300 }, ".small": { width: 192, height: 116 } };

export const getStaticPaths = () =>
  ART_NAMES.filter((name) => name !== "home").flatMap((art) =>
    Object.entries(SIZES).map(([suffix, size]) => ({ params: { name: art + suffix }, props: { art, size } })),
  );

export const GET: APIRoute = async ({ props }) => {
  const picture = await sharp(join(FOLDER, `${props.art}.webp`))
    .resize({ ...props.size, withoutEnlargement: true })
    .webp({ quality: 74 })
    .toBuffer();
  return new Response(new Uint8Array(picture), { headers: { "Content-Type": "image/webp" } });
};
