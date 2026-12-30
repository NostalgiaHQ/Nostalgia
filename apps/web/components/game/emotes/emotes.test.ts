import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { EmoteMode } from "@nostalgia/theme/src/emotes/codes";
import { EmoteText } from "./EmoteText";

const shown = (text: string, emotes: EmoteMode | null) =>
  renderToStaticMarkup(createElement(EmoteText, { text, emotes }));

describe("the emoticons in the games' chats", () => {
  it("show in the line, named for screen readers", () => {
    const html = shown("nice :headshot: :D", "csdm");
    expect(html).toMatch(/^nice <svg/);
    expect(html).toContain('aria-label="headshot"');
    expect(html).toContain('aria-label="grin"');
    expect(html).not.toContain(":D");
  });

  it("stay as typed for a player who has them off, and never let a line write the page", () => {
    expect(shown("nice :D", null)).toBe("nice :D");
    expect(shown("<b>:)</b> :)", "classic")).toMatch(/^&lt;b&gt;:\)&lt;\/b&gt; <svg/);
  });
});
