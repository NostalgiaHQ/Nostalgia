import { join } from "node:path";
import { compile } from "sass";
import { expect, it } from "vitest";

it("grows with the HUD: every length but a hairline is in the HUD's own pixels", () => {
  const root = join(import.meta.dirname, "../../../../..");
  const { css } = compile(join(import.meta.dirname, "Front.module.scss"), {
    loadPaths: [join(root, "node_modules"), join(root, "packages/theme/scss")],
  });
  const own = css
    .replace(/@(?:media|container)[^{]*\{/g, "{") // a screen's size is in real pixels
    .replace(/var\(--hud-px, 1px\)/g, "");
  expect(
    [...own.matchAll(/[^;{}]*?(-?[\d.]+)px[^;{}]*/g)]
      .filter(([, n]) => Math.abs(Number(n)) > 1)
      .map(([rule]) => rule.trim()),
  ).toEqual([]);
});
