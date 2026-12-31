// How each site shows itself outside its own page: in search results, in links to it, and as an app on a computer or
// phone. Everything is named after the site, since one build serves them all. Pure, for the Worker and the build.
import { type GameSite, type GameSiteId, siteUrl } from "@nostalgia/protocol/gameSites";
import { WEBSITE } from "@nostalgia/protocol/website";

/** The page's background (src/styles/_tokens.scss), which the icons stand on and the installed app's frame takes. */
const COLOURS: Record<GameSiteId, string> = {
  cstrike: "#15170f",
  quake: "#120605",
  halflife: "#14110d",
  dayofdefeat: "#1b1a14",
  enemyterritory: "#0e1112",
  openarena: "#101014",
};
export const colourOf = ({ id }: Pick<GameSite, "id">): string => COLOURS[id];

/**
 * The picture an install window shows: the game as it looks in a browser (`shots`, apps/site/src/assets/shots/game), or
 * our own picture of a mode (`art`, apps/server/src/assets/art). Enemy Territory's site shows none of the game's.
 */
export const SHOTS: Record<GameSiteId, { from: "shots" | "art"; name: string }> = {
  cstrike: { from: "shots", name: "classic-bomb-planted" },
  quake: { from: "shots", name: "quake3-ready" },
  halflife: { from: "shots", name: "halflife-crossfire" },
  dayofdefeat: { from: "shots", name: "dayofdefeat-anzio" },
  enemyterritory: { from: "art", name: "etobj" },
  openarena: { from: "art", name: "oactf" },
};
export const SHOT_SIZE = { width: 1280, height: 720 };
export const SHARE_SIZE = { width: 1200, height: 630 };

/** The site's name in search results and as an app, as its domain has it: "Browser Quake". */
export const siteName = ({ short }: Pick<GameSite, "short">): string => `Browser ${short}`;
export const title = ({ name }: Pick<GameSite, "name">): string => `Play ${name} in your browser`;
export const description = ({ name }: Pick<GameSite, "name">): string =>
  `${name} servers you can join from a browser tab, for free. Nothing to install and no account.`;

export const files = ({ id }: Pick<GameSite, "id">) => ({
  svg: `/${id}.svg`,
  ico: `/${id}.ico`,
  /** For search results, which want more than 48 pixels. */
  search: `/${id}-96.png`,
  touch: `/${id}-touch-180.png`,
  small: `/${id}-192.png`,
  large: `/${id}-512.png`,
  maskable: `/${id}-maskable-512.png`,
  manifest: `/${id}.webmanifest`,
  share: `/${id}-share.jpg`,
  shot: `/${id}-shot.jpg`,
});

const sizes = ({ width, height }: { width: number; height: number }) => `${width}x${height}`;

export function manifest(site: GameSite) {
  const own = files(site);
  const shot = { src: own.shot, sizes: sizes(SHOT_SIZE), type: "image/jpeg", label: `${site.name} in a browser` };
  return {
    id: "/",
    name: siteName(site),
    short_name: site.short,
    description: description(site),
    lang: "en",
    categories: ["games", "entertainment"],
    start_url: "/",
    scope: "/",
    display: "standalone",
    theme_color: colourOf(site),
    background_color: colourOf(site),
    icons: [
      { src: own.small, sizes: "192x192", type: "image/png" },
      { src: own.large, sizes: "512x512", type: "image/png" },
      { src: own.maskable, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Browsers on a computer show the wide ones in their install window, and those on a phone the others.
    screenshots: [{ ...shot, form_factor: "wide" }, shot],
  };
}

/** What search engines read besides the text: the site's name, its page and picture, and the game it is about. */
export function searchData(site: GameSite) {
  const url = siteUrl(site);
  const at = (path: string) => new URL(path, url).href;
  const own = files(site);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${url}#site`,
        name: siteName(site),
        alternateName: [title(site), site.host],
        url,
        publisher: {
          "@type": "Organization",
          name: "Nostalgia",
          url: `${WEBSITE}/`,
          logo: `${WEBSITE}/icon-512x512.png`,
        },
      },
      {
        "@type": "WebPage",
        "@id": url,
        url,
        name: title(site),
        description: description(site),
        inLanguage: "en",
        isPartOf: { "@id": `${url}#site` },
        primaryImageOfPage: { "@type": "ImageObject", url: at(own.share), ...SHARE_SIZE },
        about: { "@type": "VideoGame", name: site.name },
      },
    ],
  };
}

export const robots = (site: GameSite): string =>
  `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${siteUrl(site)}sitemap.xml\n`;

export function sitemap(site: GameSite): string {
  const url = siteUrl(site);
  const own = files(site);
  const images = [own.share, own.shot].map(
    (path) => `<image:image><image:loc>${new URL(path, url).href}</image:loc></image:image>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"><url><loc>${url}</loc>${images.join("")}</url></urlset>\n`;
}
