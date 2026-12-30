// The sitemap search engines read: every page, with the picture that stands for it, built with the site.
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import type { ArtName } from "../lib/games";
import { shareImage } from "../lib/share";
import { TABS } from "../lib/site";

export const GET: APIRoute = async ({ site }) => {
  const [docs, games] = await Promise.all([getCollection("docs"), getCollection("games")]);
  const pages: { path: string; art?: ArtName }[] = [
    ...TABS.map(({ href }) => ({ path: href })),
    ...games.map(({ id, data }) => ({ path: `/games/${id}/`, art: data.art })),
    ...docs.map(({ id }) => ({ path: `/docs/${id}/` })),
  ];
  const urls = await Promise.all(
    pages.map(async ({ path, art }) => {
      const picture = art && (await shareImage(art, site)).href;
      const image = picture ? `<image:image><image:loc>${picture}</image:loc></image:image>` : "";
      return `<url><loc>${new URL(path, site).href}</loc>${image}</url>`;
    }),
  );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${urls.join("")}</urlset>\n`,
    { headers: { "content-type": "application/xml" } },
  );
};
