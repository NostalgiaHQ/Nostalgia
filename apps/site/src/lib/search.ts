// What search engines read besides the text: the site, its publisher and its apps on the home page, and on every other
// page its place in the site.
import { CLIENT_DOWNLOADS, DOCKER, IMAGE, REPO, TABS } from "./site";

export type Crumb = { name: string; href: string };

/** The pages above this one and the page itself: Home, its section, and it. */
export function trail(canonical: URL, name: string): Crumb[] {
  const parents = TABS.filter(({ href }) => canonical.pathname.startsWith(href) && canonical.pathname !== href);
  return [...parents.map(({ label, href }) => ({ name: label, href })), { name, href: canonical.pathname }];
}

/** The two apps. Both are free, which Google asks an app to say with a price of 0. */
const apps = (home: string) =>
  [
    {
      name: "Nostalgia Game Server",
      description:
        "Hosts Counter-Strike 1.6, Quake III Arena and Half-Life Deathmatch servers, with a control page to run them.",
      operatingSystem: "Linux, Windows, macOS, Docker",
      url: new URL(DOCKER, home).href,
      installUrl: `https://${IMAGE}`,
    },
    {
      name: "Nostalgia game client",
      description:
        "Plays Counter-Strike 1.6, Quake III Arena and Half-Life Deathmatch on the servers people host with Nostalgia.",
      operatingSystem: "Windows, macOS, Linux",
      url: new URL(CLIENT_DOWNLOADS, home).href,
    },
  ].map((app) => ({
    "@type": "SoftwareApplication",
    applicationCategory: "GameApplication",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@id": `${home}#publisher` },
    ...app,
  }));

/** Google reads the site's name from the home page. Other pages describe their place in the site. */
export function searchData(canonical: URL, name: string) {
  const home = new URL("/", canonical).href;
  if (canonical.href === home) {
    return {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebSite",
          name: "Nostalgia",
          alternateName: ["Nostalgia Game Server", "nostalgia-games-server.download"],
          url: home,
          publisher: { "@id": `${home}#publisher` },
        },
        {
          "@type": "Organization",
          "@id": `${home}#publisher`,
          name: "Nostalgia",
          url: home,
          logo: new URL("/icon-512x512.png", home).href,
          sameAs: [REPO],
        },
        ...apps(home),
      ],
    };
  }
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail(canonical, name).map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: new URL(crumb.href, home).href,
    })),
  };
}

/** Keep content from a guide's title inside the JSON-LD script even if it contains an HTML end tag. */
export function jsonLd(data: ReturnType<typeof searchData>) {
  return JSON.stringify(data).replaceAll("<", "\\u003c");
}
