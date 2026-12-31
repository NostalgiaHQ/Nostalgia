import { join } from "node:path";
import { compile } from "sass";
import { expect, it } from "vitest";
import { MODE_TILES } from "./games";

const styles = join(import.meta.dirname, "../styles");
const css = (file: string) =>
  compile(join(styles, file), { loadPaths: [join(import.meta.dirname, "../../../../node_modules")] }).css;
const rule = (sheet: string, selector: string) => sheet.split(`${selector} {`)[1]?.split("}")[0] ?? "";

it("links on a picture take the picture's own accent, not the page's", () => {
  expect(rule(css("_tokens.scss"), ".on-art")).toContain("--accent-text: var(--accent)");
});

it("the dock shares its width among every mode there is", () => {
  expect(rule(css("dock.module.scss"), ".dock")).toMatch(new RegExp(`/ ${MODE_TILES.length}\\)`));
});
