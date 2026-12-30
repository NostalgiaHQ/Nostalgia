import { describe, expect, it } from "vitest";
import { WEBSITE_LINKS } from "@nostalgia/protocol/website";
import { outsideLink } from "./outside";

describe("what the window may open in the browser", () => {
  it("opens the site's pages", () => {
    expect(outsideLink("https://nostalgia-games-server.download/downloads/")).toBe(
      "https://nostalgia-games-server.download/downloads/",
    );
    expect(outsideLink("https://www.nostalgia-games-server.download/")).toBe(
      "https://www.nostalgia-games-server.download/",
    );
  });

  it("opens an update's installer and release, in Nostalgia's repository on GitHub", () => {
    const file = "https://github.com/NostalgiaHQ/Nostalgia/releases/download/v0.24.0/nostalgia-client-macos-arm64.dmg";
    expect(outsideLink(file)).toBe(file);
    const page = "https://github.com/NostalgiaHQ/Nostalgia/releases/tag/v0.24.0";
    expect(outsideLink(page)).toBe(page);
  });

  it("opens every link of the logo's menu", () => {
    for (const { href } of WEBSITE_LINKS) expect(outsideLink(href)).toBe(href);
  });

  it("opens nothing else", () => {
    for (const url of [
      "http://nostalgia-games-server.download/",
      "https://nostalgia-games-server.download.example.org/",
      "https://github.com/someone-else/Nostalgia/releases",
      "https://user:pass@github.com/NostalgiaHQ/Nostalgia/releases",
      "file:///etc/passwd",
      "javascript:alert(1)",
      "not a link",
    ])
      expect(outsideLink(url), url).toBeUndefined();
  });
});
