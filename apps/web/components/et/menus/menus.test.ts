import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { compile } from "sass";
import { describe, expect, it } from "vitest";
import { MENUS, readAddress } from "@/lib/et/hud/preview/address";
import { previewHud } from "@/lib/et/hud/preview/hud";
import { sceneOf } from "@/lib/et/hud/preview/moments";
import { PreviewMenu } from "./MenusPreview";

const nothing = () => {};
/** A menu in a state of the page /dev/et, as markup. */
function markup(view: string, is: string, more: Record<string, string> = {}): string {
  const { match, open } = sceneOf(readAddress({ view, is, ...more }));
  return renderToStaticMarkup(
    createElement(PreviewMenu, { hud: previewHud(match), open: open!, onOpen: nothing, onClose: nothing }),
  );
}
/** The menus of this folder: the HUD draws the questions and the sights. */
const STATES = Object.entries(MENUS)
  .filter(([view]) => view !== "ask" && view !== "sight")
  .flatMap(([view, states]) => states.map((is) => [view, is] as const));
const buttonsOf = (html: string) =>
  [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/gs)].map(([, attributes = "", inside = ""]) => ({
    attributes,
    words: inside
      .replace(/<kbd[^>]*>.*?<\/kbd>/gs, "")
      .replace(/<[^>]*>/g, "")
      .trim(),
  }));

describe("the menus", () => {
  it.each(STATES)("have a name for everything one can press: %s %s", (view, is) => {
    const html = markup(view, is);
    expect(html).toContain("aria-label");
    for (const { attributes, words } of buttonsOf(html)) expect(words || attributes).toMatch(/\p{L}/u);
  });

  it.each(STATES)("say why a choice is locked: %s %s", (view, is) => {
    const locked = buttonsOf(markup(view, is)).filter(({ attributes }) => attributes.includes('aria-disabled="true"'));
    expect(locked.filter(({ attributes }) => !/title="[^"]+"/.test(attributes))).toEqual([]);
  });

  // The lists beside the crosshair leave the keyboard to the game.
  it.each(STATES.filter(([view]) => !["voice", "team", "vote"].includes(view)))(
    "let Tab stop once in each row of choices: %s %s",
    (view, is) => {
      const rows = [...markup(view, is).matchAll(/<div role="group"[^>]*>(.*?)<\/div>/gs)]
        .map(([, inside = ""]) => buttonsOf(inside))
        .filter((buttons) => buttons.length > 0);
      const stops = rows.map((row) => row.filter(({ attributes }) => attributes.includes('tabindex="0"')).length);
      expect(stops).toEqual(rows.map(() => 1));
    },
  );
});

describe("joining", () => {
  it("asks one question at a time, with what is chosen along the bottom", () => {
    const html = markup("join", "class");
    expect(html).toContain("What will you be?");
    expect(html).not.toContain("Which weapon?");
    expect(html).toContain("Join the Allies");
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
  });
  it("has nothing to close for who is not in the match", () => {
    expect(markup("join", "class")).not.toContain("Close");
    expect(markup("join", "change")).toContain("Close");
    // Nothing new: the clear button goes back by itself.
    expect(markup("join", "again")).not.toContain("Close");
  });
  it("shows what the server said, in the place of the help", () => {
    const [refused, asked] = [markup("join", "refused"), markup("join", "class")];
    expect(refused).toMatch(/role="status"[^>]*>.*Covert Ops is not available!/s);
    expect(refused).not.toContain("You change it at any new start.");
    expect(asked).toMatch(/role="status"[^>]*><\/div>/);
  });
});

describe("the scores", () => {
  it("have all of two full sides", () => {
    expect(markup("scores", "full", { men: "16" }).match(/<tr/g)).toHaveLength(2 + 32);
  });
});

describe("the objectives beside the starting places", () => {
  it("stand in the map's own order", () => {
    const html = markup("join", "start");
    const names = ["Old City flag", "Old City wall", "North gun", "South gun"].map((name) => html.lastIndexOf(name));
    expect(names).toEqual(names.toSorted((a, b) => a - b));
    expect(names[0]).toBeGreaterThan(0);
  });
});

describe("the end", () => {
  it("counts down to the next map, and says when one is ready", () => {
    const html = markup("end", "all");
    expect(html).toContain("The Allies win");
    expect(html).toContain("0:38");
    expect(html).toContain("Ready");
  });

  it("keeps what is said beside the keys: a long line goes on in a second one, and no more lines than fit show", () => {
    const { css } = compile(join(import.meta.dirname, "EndTalk.module.scss"));
    expect(css).toMatch(/\.talk li \{[^}]*overflow: hidden;[^}]*-webkit-line-clamp: 2/);
    expect(css).toMatch(/\.talk ol \{[^}]*max-block-size: calc\(var\(--lines\) \* 1lh\)/);
    expect(css).not.toMatch(/\.talk li \{[^}]*nowrap/);
    expect(markup("end", "all")).toMatch(/<ol role="log" style="--lines:\d"/);
  });
});
