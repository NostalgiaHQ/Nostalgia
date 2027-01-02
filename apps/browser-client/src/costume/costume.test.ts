import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { GAME_SITES, LIST_SITE } from "@nostalgia/protocol/gameSites";
import { compile } from "sass";
import { describe, expect, it } from "vitest";
import { cameFrom, exitTo, inviteLink } from "../place";
import { costumeOf, titleOf, wear } from "./costume";

const { cstrike, quake, halflife, dayofdefeat, enemyterritory, openarena } = GAME_SITES;
const root = join(import.meta.dirname, "../../../..");

describe("the costume a play link asks for", () => {
  it("is its site's, on the page that plays the site's game", () => {
    expect(costumeOf("?server=203.0.113.7:27015&from=cstrike", ["cs16", "hldm"])).toBe(cstrike);
    expect(costumeOf("?from=halflife", ["cs16", "hldm"])).toBe(halflife);
    expect(costumeOf("?from=dayofdefeat", ["cs16", "hldm", "dod"])).toBe(dayofdefeat);
    expect(costumeOf("?from=quake", ["quake3"])).toBe(quake);
    expect(costumeOf("?from=enemyterritory", ["et"])).toBe(enemyterritory);
    expect(costumeOf("?from=openarena", ["openarena"])).toBe(openarena);
  });

  it("is none for the main site's visitors, another page's site or a made-up one", () => {
    for (const search of ["", "?server=203.0.113.7:27015", "?from=quake", "?from=toString", "?from=evil.test"])
      expect(costumeOf(search, ["cs16", "hldm"]), search).toBeUndefined();
  });

  it("marks the page's root, and leaves it alone without one", () => {
    const page = { dataset: {} as DOMStringMap };
    wear(undefined, page);
    expect(page.dataset).toEqual({});
    wear(quake, page);
    expect(page.dataset).toEqual({ costume: "quake" });
  });
});

describe("the way back", () => {
  it("leads to the site a player came from, after the page has said why the match ended", () => {
    expect(exitTo(cstrike)).toEqual({
      href: "https://browser-cstrike.win/",
      label: "Back to browser-cstrike.win",
      stays: true,
    });
    expect(exitTo()).toEqual({ href: "/servers/", label: "Back to servers", stays: false });
  });

  it("keeps an invited friend in the same clothes", () => {
    const page = "https://nostalgia-games-server.download/play/";
    const link = new URL(inviteLink(page, "203.0.113.7:27015", halflife));
    expect(link.searchParams.get("server")).toBe("203.0.113.7:27015");
    expect(costumeOf(link.search, ["hldm"])).toBe(halflife);
    expect(inviteLink(page, "203.0.113.7:27015")).toBe(`${page}?server=203.0.113.7:27015`);
  });

  it("leads to the page with every game's servers, in the page's own clothes", () => {
    const search = "?server=203.0.113.7:27015&from=frag16";
    expect(costumeOf(search, ["cs16"])).toBeUndefined();
    const from = cameFrom(search);
    expect(exitTo(from)).toEqual({ href: "https://frag16.com/", label: "Back to frag16.com", stays: true });
    expect(inviteLink("https://example.com/play/", "203.0.113.7:27015", from)).toBe(
      `https://example.com/play/${search}`,
    );
    expect(titleOf("Dust", from)).toBe("Dust · frag16.com");
    expect(cameFrom("?from=quake", quake)).toBe(quake);
    expect(cameFrom("?from=elsewhere")).toBeUndefined();
    expect(LIST_SITE.host).toBe("frag16.com");
  });

  it("is under the site's name in the tab", () => {
    expect(titleOf("Dust", cstrike)).toBe("Dust · browser-cstrike.win");
    expect(titleOf("Dust")).toBe("Dust · Nostalgia");
  });
});

describe("the costumes' styles", () => {
  /** The sites with a costume here. OpenArena's is its own screen's: components/openarena/_costume.scss. */
  const dressed = Object.keys(GAME_SITES).filter((id) => id !== "openarena");
  const sheet = (name: string) =>
    compile(join(import.meta.dirname, `${name}.scss`), { loadPaths: [join(root, "node_modules")] }).css;
  const looks = (css: string) =>
    [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .map(([, selector, body]) => ({ selector: selector!.trim(), body: body! }))
      .filter(({ selector }) => !selector.endsWith("@font-face"));

  it("dress only the windows around a match on Xash3D's page, never the HUD", () => {
    const selectors = looks(sheet("page")).map(({ selector }) => selector);
    expect(selectors).toEqual(dressed.map((id) => `:root[data-costume=${id}] .glass`));
  });

  it("dress only the cards and menus on Enemy Territory's page, never the HUD", () => {
    const selectors = looks(sheet("et")).map(({ selector }) => selector);
    expect(selectors).toEqual(dressed.map((id) => `:root[data-costume=${id}] .et-window`));
  });

  it("are the select screen's own for OpenArena's site", () => {
    const own = readFileSync(join(root, "apps/web/components/openarena/_costume.scss"), "utf8");
    expect(own).toContain(`[data-costume="${openarena.id}"]`);
    // Its lettering is on the page too.
    expect(own).toContain('"Anybody"');
    expect(sheet("../openarena/fonts")).toMatch(/font-family: "?Anybody/);
  });

  it("find their fonts and pictures on the main site", () => {
    const addresses = [...`${sheet("page")}${sheet("quake3")}${sheet("et")}`.matchAll(/url\("([^"]+)"\)/g)].map(
      ([, url]) => url!,
    );
    expect(addresses.length).toBeGreaterThan(10);
    const places: [string, string][] = [
      ["/fonts/", "packages/theme/fonts"],
      ["/maps/", "apps/site/public/maps"],
      ["/play/quake3/art/", "apps/server/src/assets/art"],
      ["/play/et/art/", "apps/server/src/assets/art"],
    ];
    for (const address of addresses) {
      const [at, folder] = places.find(([start]) => address.startsWith(start))!;
      expect(existsSync(join(root, folder, address.slice(at.length))), address).toBe(true);
    }
  });

  it("keep their words readable", () => {
    const light = (hex: string) => {
      const full = hex.length === 4 ? hex.slice(1).replace(/./g, "$&$&") : hex.slice(1);
      const [r, g, b] = [0, 2, 4].map((at) => {
        const c = Number.parseInt(full.slice(at, at + 2), 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    for (const { selector, body } of looks(sheet("quake3"))) {
      const value = (name: string) => new RegExp(`--${name}: (#[0-9a-f]+);`).exec(body)?.[1] ?? "";
      const contrast = (a: string, b: string) => {
        const [dark, bright] = [light(value(a)), light(value(b))].sort((x, y) => x - y);
        return (bright! + 0.05) / (dark! + 0.05);
      };
      for (const words of ["text", "text-2", "muted", "dim", "bad-text"])
        expect(contrast(words, "solid"), `${selector} ${words}`).toBeGreaterThanOrEqual(4.5);
      // The button's words are large and bold.
      expect(contrast("on-fill", "fill"), selector).toBeGreaterThanOrEqual(3);
    }
  });
});
