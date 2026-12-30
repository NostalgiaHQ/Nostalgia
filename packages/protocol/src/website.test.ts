import { describe, expect, it } from "vitest";
import { REPOSITORY, repositoryLink } from "./releases";
import { WEBSITE, WEBSITE_LINKS, websiteLink } from "./website";

describe("the website's links", () => {
  it("takes the site's own pages over HTTPS", () => {
    expect(websiteLink(`${WEBSITE}/docs/`)).toBe(`${WEBSITE}/docs/`);
    expect(websiteLink("https://www.nostalgia-games-server.download/")).toBeDefined();
  });

  it("takes nothing that only looks like them", () => {
    for (const url of [
      "http://nostalgia-games-server.download/",
      "https://nostalgia-games-server.download.example.org/",
      "https://notnostalgia-games-server.download/",
      "https://nostalgia-games-server.download@example.org/",
      "https://someone@nostalgia-games-server.download/",
      "https://nostalgia-games-server.download:8443/",
      "https://frag16.com/",
      "javascript:alert(1)",
      "not a link",
    ])
      expect(websiteLink(url), url).toBeUndefined();
  });

  it("gives the apps' menu only links their windows may open", () => {
    for (const { href } of WEBSITE_LINKS)
      expect(websiteLink(href) ?? repositoryLink(`${href}/releases`), href).toBeTruthy();
    expect(WEBSITE_LINKS.map(({ href }) => href)).toContain(REPOSITORY);
  });
});
