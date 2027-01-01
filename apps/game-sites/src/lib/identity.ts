// How each site shows itself outside its own page: in search results, in links to it, and as an app on a computer or
// phone. Everything is named after the site, since one build serves them all. Pure, for the Worker and the build.
import { type FromSite, GAME_SITES, type GameSite, LIST_SITE, siteUrl } from "@nostalgia/protocol/gameSites";
import { WEBSITE } from "@nostalgia/protocol/website";

/** The page's background (src/styles/_tokens.scss), which the icons stand on and the installed app's frame takes. */
const COLOURS: Record<FromSite["id"], string> = {
  cstrike: "#15170f",
  quake: "#120605",
  halflife: "#14110d",
  dayofdefeat: "#1b1a14",
  enemyterritory: "#0e1112",
  openarena: "#101014",
  frag16: "#131316",
};
export const colourOf = ({ id }: Pick<FromSite, "id">): string => COLOURS[id];

/**
 * The picture an install window shows: the game as it looks in a browser (`shots`, apps/site/src/assets/shots/game), or
 * our own picture of a mode (`art`, apps/server/src/assets/art). Enemy Territory's site shows none of the game's.
 */
export const SHOTS: Record<FromSite["id"], { from: "shots" | "art"; name: string }> = {
  cstrike: { from: "shots", name: "classic-bomb-planted" },
  quake: { from: "shots", name: "quake3-ready" },
  halflife: { from: "shots", name: "halflife-crossfire" },
  dayofdefeat: { from: "shots", name: "dayofdefeat-anzio" },
  enemyterritory: { from: "art", name: "etobj" },
  openarena: { from: "art", name: "oactf" },
  frag16: { from: "shots", name: "classic-bomb-planted" },
};
export const SHOT_SIZE = { width: 1280, height: 720 };
export const SHARE_SIZE = { width: 1200, height: 630 };
/** What the picture of a link to the page with every game's servers shows (design/frag16-share.html). */
export const LIST_SHARE_ALT = "frag16: play classic shooters in your browser. Six games side by side.";

/** The page with every game's servers is under its domain's name, and its games'. */
const isList = (site: Named): site is typeof LIST_SITE => site.id === LIST_SITE.id;
type Named = typeof LIST_SITE | Pick<GameSite, "id" | "name" | "short">;

/** The site's name in search results and as an app, as its domain has it: "Browser Quake". */
export const siteName = (site: Named): string => (isList(site) ? site.id : `Browser ${site.short}`);
/** Its name where there is room for little. */
export const shortName = (site: Named): string => (isList(site) ? site.id : site.short);
export const title = (site: Named): string =>
  isList(site) ? "Play CS 1.6, Quake 3 and Half-Life in your browser | frag16" : `Play ${site.name} in your browser`;
export const description = (site: Named): string =>
  isList(site)
    ? "Every public CS 1.6, Quake 3, Half-Life, Day of Defeat, Enemy Territory and OpenArena server on one page. Pick one and play in a browser tab, for free."
    : `${site.name} servers you can join from a browser tab, for free. Nothing to install and no account.`;

export const files = ({ id }: Pick<FromSite, "id">) => ({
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

export function manifest(site: FromSite) {
  const own = files(site);
  const shot = {
    src: own.shot,
    sizes: sizes(SHOT_SIZE),
    type: "image/jpeg",
    label: isList(site) ? "Counter-Strike 1.6 in a browser" : `${site.name} in a browser`,
  };
  return {
    id: "/",
    name: siteName(site),
    short_name: shortName(site),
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

/** What search engines read besides the text: the site's name, its page and picture, and the game or games it is about. */
export function searchData(site: FromSite) {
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
        alternateName: [isList(site) ? "Frag 16" : title(site), site.host],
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
        about: (isList(site) ? Object.values(GAME_SITES) : [site]).map(({ name }) => ({ "@type": "VideoGame", name })),
      },
    ],
  };
}

export const robots = (site: FromSite): string =>
  `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${siteUrl(site)}sitemap.xml\n`;

export function sitemap(site: FromSite): string {
  const url = siteUrl(site);
  const own = files(site);
  const images = [own.share, own.shot].map(
    (path) => `<image:image><image:loc>${new URL(path, url).href}</image:loc></image:image>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"><url><loc>${url}</loc>${images.join("")}</url></urlset>\n`;
}
