import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { GAME_SITES } from "@nostalgia/protocol/gameSites";
import { describe, expect, it } from "vitest";
import { HOST_GUIDE } from "./links";

const source = join(import.meta.dirname, "..");
const read = (...paths: string[]) => paths.map((path) => readFileSync(join(source, path), "utf8")).join("\n");

/** Each kind of page, with the parts it is made of. */
const PAGES = {
  "a game's own menu": read("components/Page.astro", "components/How.astro", "pages/[site]/index.astro"),
  "Enemy Territory's radio": read(
    "components/Page.astro",
    "components/How.astro",
    "pages/enemyterritory/index.astro",
    ...globSync("components/radio/*.astro", { cwd: source }),
  ),
  "OpenArena's stage": read("components/Page.astro", "components/How.astro", "pages/openarena/index.astro"),
};

describe.each(Object.entries(PAGES))("the links of %s", (_name, page) => {
  const linksNamed = (label: string) =>
    [...page.matchAll(/<a (?:class="[^"]*" )?href=(\S+?)>([\s\S]*?)<\/a>/g)]
      .filter(([, , text]) => text!.includes(label))
      .map(([, href]) => href);

  it("open Nostalgia's hosting guide straight away, from the menus and the footer", () => {
    expect(HOST_GUIDE).toBe("https://nostalgia-games-server.download/host/");
    // OpenArena's page has no menu, only the links at its top.
    for (const label of ["Host your own", "Host a server"]) {
      expect(linksNamed(label).length, label).toBeGreaterThan(0);
      expect(new Set(linksNamed(label)), label).toEqual(new Set(["{HOST_GUIDE}"]));
    }
  });

  it("within the page lead to a place that exists", () => {
    const targets = [...page.matchAll(/href(?::\s*|=)"#([\w-]+)"/g)].map(([, id]) => id!);
    expect(targets.length).toBeGreaterThanOrEqual(3);
    for (const id of targets) expect(page).toContain(`id="${id}"`);
  });
});

it("every site's folder is in the Worker's settings, with its domain", () => {
  const settings = read("../wrangler.jsonc");
  for (const { id, host } of Object.values(GAME_SITES)) {
    expect(settings).toContain(`"/${id}/*"`);
    expect(settings).toContain(`"pattern": "${host}"`);
  }
});

it("frag16.com's old addresses reach the Worker, which redirects them", () => {
  const settings = read("../wrangler.jsonc");
  for (const path of ["servers*", "games*", "docs*", "host*", "downloads*", "play*", "install.sh"])
    expect(settings).toContain(`"/${path}"`);
});
