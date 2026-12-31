import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LicenceText, LicenceWindow } from "./LicenceWindow";

describe("the licence of the game files", () => {
  const licence = { title: "AGREEMENT", text: "1. Grant.\n\n2. Prohibitions:\n\na. rent;\n\n\n8. General." };

  it("shows every paragraph of it, in order", () => {
    expect(renderToStaticMarkup(createElement(LicenceText, licence))).toBe(
      "<h3>AGREEMENT</h3><p>1. Grant.</p><p>2. Prohibitions:</p><p>a. rent;</p><p>\n8. General.</p>",
    );
  });

  it("can be read with the keyboard and closed", () => {
    const html = renderToStaticMarkup(
      createElement(LicenceWindow, { licence, about: "id Software gives them away.", onClose: () => {} }),
    );
    expect(html).toMatch(/tabindex="0" role="region" aria-label="Licence"><h3>AGREEMENT/);
    expect(html).toContain(">Close</button>");
    expect(html).toContain("id Software gives them away.");
  });
});
