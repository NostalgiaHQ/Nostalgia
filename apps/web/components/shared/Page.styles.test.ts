import { join } from "node:path";
import { compile } from "sass";
import { describe, expect, it } from "vitest";

describe("the styles of an id Tech 3 game's page", () => {
  const root = join(import.meta.dirname, "../../../..");
  const { css } = compile(join(import.meta.dirname, "Page.module.scss"), {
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

  it("let the game show around what stands over it", () => {
    expect(css).toMatch(/^\.screen \{[^}]*background: #000;/m);
    expect(css).toMatch(/^\.clear \{\s*background: none;/m);
    expect(css.lastIndexOf(".clear {")).toBeGreaterThan(css.lastIndexOf("\n.screen {"));
  });

  it("make the card lower in a low window, but only for a game with a long setup", () => {
    const at = css.indexOf("@media (width >= 900px) and (height < 700px)");
    const [before, low] = [css.slice(0, at), css.slice(at)];
    for (const rule of [".scene {", ".card {", ".name input {", ".main:not(.enter) {"]) {
      const selectors = low.split("\n").filter((line) => line.endsWith(rule));
      expect(selectors.length, rule).toBeGreaterThan(0);
      for (const selector of selectors) expect(selector.trim()).toMatch(/^\.screen\[data-long\] /);
    }
    // After the rules it changes, or a costume's heavier ones would have the last word.
    for (const rule of ["\n.scene {", "\n.card {", "\n.name input {", ".main {"])
      expect(before.lastIndexOf(rule), rule).toBeGreaterThan(-1);
    expect(low).not.toMatch(/^\.(scene|card|name|main)/m);
  });
});
