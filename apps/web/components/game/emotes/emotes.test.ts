import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EMOTE_MODES, type EmoteMode, emotesOf, NAMED } from "@/lib/shared/emotes";
import { drawingOf } from "./Emote";
import { EmoteText } from "./EmoteText";
import { NAMED_ART } from "./named";

const shown = (text: string, emotes: EmoteMode | null) =>
  renderToStaticMarkup(createElement(EmoteText, { text, emotes }));

describe("the emoticons' pictures", () => {
  it("draw every picture of every mode, on characters of their own", () => {
    for (const mode of EMOTE_MODES)
      for (const name of emotesOf(mode)) expect(drawingOf(mode, name).length, `${mode} ${name}`).toBeGreaterThan(0);
    expect(new Set(EMOTE_MODES.map((mode) => JSON.stringify(drawingOf(mode, "smile")))).size).toBe(EMOTE_MODES.length);
  });

  it("have none that no mode uses", () => {
    expect(Object.keys(NAMED_ART).sort()).toEqual([...new Set(Object.values(NAMED).flat())].sort());
  });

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
