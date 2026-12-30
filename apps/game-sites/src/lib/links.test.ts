import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("../pages/[site]/index.astro", import.meta.url), "utf8");
const linksNamed = (label: string) =>
  [...page.matchAll(/<a href=(\S+?)>([\s\S]*?)<\/a>/g)]
    .filter(([, , text]) => text!.includes(label))
    .map(([, href]) => href);

describe("a game site's links", () => {
  it("open Nostalgia's hosting guide straight away, from the menus and the footer", () => {
    expect(page).toContain("const HOST_GUIDE = `${WEBSITE}/host/`;");
    expect(linksNamed("Host your own")).toEqual(["{HOST_GUIDE}", "{HOST_GUIDE}"]);
    expect(linksNamed("Host a server")).toEqual(["{HOST_GUIDE}"]);
  });

  it("within the page lead to a place that exists", () => {
    const targets = [...page.matchAll(/href="#([\w-]+)"/g)].map(([, id]) => id!);
    expect(targets.length).toBeGreaterThan(0);
    for (const id of targets) expect(page).toContain(`id="${id}"`);
  });
});
