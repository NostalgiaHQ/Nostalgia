import { join } from "node:path";
import { compile } from "sass";
import { describe, expect, it } from "vitest";

describe("the Quake III Arena page's styles", () => {
  const root = join(import.meta.dirname, "../../../..");
  const { css } = compile(join(import.meta.dirname, "Quake3.module.scss"), {
    loadPaths: [join(root, "node_modules"), join(root, "packages/theme/scss")],
  });

  it("have the mode's symbols behind the dark and light themes, as the server's page does", () => {
    for (const theme of ["dark", "light"]) {
      for (const layer of ["before", "after"])
        expect(css).toMatch(new RegExp(`:global\\(\\[data-theme="?${theme}"?\\]\\) \\.wall::${layer}`));
    }
    expect(css).toContain("mask: var(--symbols)");
    expect(css).toContain("var(--symbols-shade-phone)");
  });

  it("leave the admins' bar its own icons, keys and focus ring", () => {
    // The bar's rules are in a cascade layer, so any of the page's would win: its search box once had a white outline.
    for (const element of ["svg", "kbd", ":focus-visible"]) {
      const selectors = [...css.matchAll(/^(\.screen [^{]+) \{/gm)]
        .map(([, selector]) => selector!)
        .filter((selector) => selector.startsWith(`.screen ${element}`));
      expect(selectors, element).toEqual([`.screen ${element}:not(:where([data-admin-bar], [data-admin-bar] *))`]);
    }
  });
});
