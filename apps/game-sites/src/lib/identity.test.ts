import { readFileSync } from "node:fs";
import { GAME_SITES, LIST_SITE, siteUrl } from "@nostalgia/protocol/gameSites";
import { markSvg } from "@nostalgia/theme/src/gameMarks";
import { describe, expect, it } from "vitest";
import { LIST_MARK } from "./frag16/mark";
import { colourOf, description, files, manifest, searchData, sitemap, title } from "./identity";
import { route } from "./route";

const sites = [...Object.values(GAME_SITES), LIST_SITE];
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe.each(sites)("$host", (site) => {
  it("can be installed as an app of its own, with its own icons and pictures", () => {
    const own = manifest(site);
    expect(own).toMatchObject({ display: "standalone", start_url: "/", scope: "/" });
    expect(own.icons.map(({ sizes }) => sizes)).toEqual(["192x192", "512x512", "512x512"]);
    const named = Object.values(files(site)) as string[];
    for (const { src } of [...own.icons, ...own.screenshots]) expect(named).toContain(src);
    expect(own.screenshots.some((shot) => "form_factor" in shot && shot.form_factor === "wide")).toBe(true);
    expect(own.screenshots.some((shot) => !("form_factor" in shot))).toBe(true);
  });

  it("has the frame of the installed app in the page's own colour", () => {
    const own = site.id === LIST_SITE.id;
    const look = read(own ? "../styles/frag16/_page.scss" : "../styles/_tokens.scss").split(
      own ? ":root {" : `.${site.id} {`,
    )[1]!;
    expect(/--bg: (#[0-9a-f]+);/.exec(look)?.[1]).toBe(colourOf(site));
  });

  it("answers for the addresses they all share with its own files", () => {
    const at = (path: string) => route(new URL(path, siteUrl(site)));
    expect(at("/favicon.ico")).toEqual({ kind: "file", path: `/${site.id}.ico` });
    expect(at("/apple-touch-icon.png")).toEqual({ kind: "file", path: `/${site.id}-touch-180.png` });
  });

  it("shows search engines its name, its page and its picture, at its own address", () => {
    const [web, page] = searchData(site)["@graph"];
    expect(web).toMatchObject({ "@type": "WebSite", url: siteUrl(site) });
    expect(page).toMatchObject({ url: siteUrl(site), name: title(site), description: description(site) });
    const picture = new URL(files(site).share, siteUrl(site)).href;
    expect(page!.primaryImageOfPage).toMatchObject({ url: picture });
    expect(sitemap(site)).toContain(`<image:loc>${picture}</image:loc>`);
  });

  it("has a mark whose colours are plain in its PNG icons", () => {
    // The renderer knows no custom properties: build.ts puts each one's fallback in its place.
    const mark = site.id === LIST_SITE.id ? LIST_MARK : markSvg(site.game);
    const colours = mark.match(/var\([^)]*\)/g) ?? [];
    for (const colour of colours) expect(colour).toMatch(/^var\(--[\w-]+, #[0-9a-f]+\)$/i);
  });
});

it("gives the sites names, titles and files that differ", () => {
  for (const of of [title, description, (site: (typeof sites)[number]) => files(site).manifest])
    expect(new Set(sites.map(of)).size).toBe(sites.length);
});
