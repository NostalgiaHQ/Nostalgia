import { describe, expect, it } from "vitest";
import { jsonLd, searchData } from "./search";

const home = new URL("https://nostalgia-games-server.download/");
const page = { title: "A page · Nostalgia", description: "What it is.", image: `${home.href}a.jpg` };
type Graph = { "@graph": Record<string, unknown>[] };
const crumbs = (data: unknown) => (data as Graph)["@graph"][1]!;

describe("search metadata", () => {
  it("identifies the site, gives its publisher a crawlable logo and offers both apps for free on the homepage", () => {
    const data = searchData(home, "Home", page) as Graph;
    const [site, publisher, ...rest] = data["@graph"];
    const apps = rest.slice(0, -1);
    expect(site).toMatchObject({ "@type": "WebSite", name: "Nostalgia", url: home.href });
    expect(publisher).toMatchObject({
      "@type": "Organization",
      logo: "https://nostalgia-games-server.download/icon-512x512.png",
    });
    expect(site!.publisher).toEqual({ "@id": publisher!["@id"] });
    expect(apps.map((app) => app.name)).toEqual(["Nostalgia Game Server", "Nostalgia game client"]);
    for (const app of apps)
      expect(app).toMatchObject({ "@type": "SoftwareApplication", offers: { price: "0" }, publisher: site!.publisher });
  });

  it("uses the current section once and includes it as a parent for individual guides", () => {
    const docs = new URL("/docs/", home);
    const guide = new URL("admins/", docs);
    const first = { "@type": "ListItem", position: 1, name: "Home", item: home.href };
    const second = { "@type": "ListItem", position: 2, name: "Docs", item: docs.href };
    expect(crumbs(searchData(docs, "Docs", page)).itemListElement).toEqual([first, second]);
    expect(crumbs(searchData(guide, "Admins", page))).toMatchObject({
      "@type": "BreadcrumbList",
      itemListElement: [first, second, { position: 3, name: "Admins", item: guide.href }],
    });
  });

  it("says which picture stands for each page, and that the page is part of the site", () => {
    const [site] = (searchData(home, "Home", page) as Graph)["@graph"];
    for (const at of [home, new URL("/docs/", home)]) {
      const own = (searchData(at, "Docs", page) as Graph)["@graph"].find((node) => node["@type"] === "WebPage");
      expect(own).toMatchObject({ url: at.href, name: page.title, description: page.description });
      expect(own!.primaryImageOfPage).toMatchObject({ url: page.image });
      expect(own!.isPartOf).toEqual({ "@id": site!["@id"] });
    }
  });

  it("preserves titles without letting them close the script element", () => {
    const data = searchData(new URL("/docs/example/", home), "Example </script> & <b>", page);
    const text = jsonLd(data);
    expect(text).not.toContain("<");
    expect(JSON.parse(text)).toEqual(data);
  });
});
