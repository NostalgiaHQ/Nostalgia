import { describe, expect, it } from "vitest";
import { jsonLd, searchData } from "./search";

const home = new URL("https://nostalgia-games-server.download/");

describe("search metadata", () => {
  it("identifies the site, gives its publisher a crawlable logo and offers both apps for free on the homepage", () => {
    const data = searchData(home, "Home") as { "@graph": Record<string, unknown>[] };
    const [site, publisher, ...apps] = data["@graph"];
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
    expect((searchData(docs, "Docs") as { itemListElement: unknown }).itemListElement).toEqual([first, second]);
    expect(searchData(guide, "Admins")).toMatchObject({
      "@type": "BreadcrumbList",
      itemListElement: [first, second, { position: 3, name: "Admins", item: guide.href }],
    });
  });

  it("preserves titles without letting them close the script element", () => {
    const data = searchData(new URL("/docs/example/", home), "Example </script> & <b>");
    const text = jsonLd(data);
    expect(text).not.toContain("<");
    expect(JSON.parse(text)).toEqual(data);
  });
});
