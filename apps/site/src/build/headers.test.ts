import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const apps = join(import.meta.dirname, "../../..");

/** The rules of a site's _headers file: how long browsers keep each path's files. */
const keeping = (app: string) =>
  Object.fromEntries(
    [...readFileSync(join(apps, app, "public/_headers"), "utf8").matchAll(/^(\/\S+)\n((?: {2}.+\n)+)/gm)].map(
      ([, path, headers]) => [path!, /Cache-Control: (.+)/.exec(headers!)?.[1]],
    ),
  );

describe.each(["site", "game-sites"])("how long browsers keep the files of apps/%s", (app) => {
  const { "/_astro/*": hashed, "/play/*": page, ...named } = keeping(app);

  it("is for good only for those whose names change with them", () => {
    expect(hashed).toBe("public, max-age=31536000, immutable");
    expect(Object.keys(named).length).toBeGreaterThan(4);
    for (const rule of Object.values(named)) expect(rule).toBe("public, max-age=86400, stale-while-revalidate=604800");
    // The play page's script keeps its name, and has to match the servers: browsers ask each time.
    expect(page).toBeUndefined();
  });

  it("is said only of folders the site has", () => {
    for (const rule of Object.keys(named)) {
      const folder = rule.slice(1, -2);
      expect(
        [`public/${folder}`, `src/pages/${folder}`].some((path) => existsSync(join(apps, app, path))),
        rule,
      ).toBe(true);
    }
  });
});
