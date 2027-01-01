import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { compile } from "sass";
import { describe, expect, it } from "vitest";
import { type PreviewAddress, readAddress } from "@/lib/et/hud/preview/address";
import { previewHud } from "@/lib/et/hud/preview/hud";
import { sceneOf } from "@/lib/et/hud/preview/moments";
import { EtHud } from "./EtHud";

/** The HUD in a moment of the preview, as text and as the page's markup. */
function shown(query: Parameters<typeof readAddress>[0], more: Partial<Parameters<typeof EtHud>[0]> = {}) {
  const address: PreviewAddress = readAddress(query);
  const hud = previewHud(sceneOf(address).match);
  const html = renderToStaticMarkup(createElement(EtHud, { hud, emotes: null, ...more }));
  return {
    html,
    text: html
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .replaceAll("&#x27;", "'"),
  };
}

/** Its four lines. */
const CROSSHAIR = /<i class="\w*cross\w*"[^>]*>(?:<b><\/b>){4}/;
const css = (name: string) => compile(join(import.meta.dirname, `${name}.module.scss`)).css;

describe("Enemy Territory's HUD", () => {
  it("shows the player, their fireteam, the weapon and the time in a fight", () => {
    const { html, text } = shown({ view: "play" });
    for (const part of ["Weber", "Vogel", "Cover me", "Kowalski", "47 XP", "+3 Light Weapons", "21:43"])
      expect(text).toContain(part);
    expect(html).toMatch(/<strong[^>]*><span[^>]*>84<\/span>/);
    expect(html).toMatch(/<strong><span[^>]*>22<\/span>.*?<\/strong><em><span[^>]*>60<\/span>/);
    expect(html).toContain('aria-label="Fireteam');
    // Only the own side's next start: the page is not told the enemy's.
    expect(html.match(/next start in/g)).toHaveLength(1);
  });

  it("shows the FPS counter to who wants it, with a dot for how many they are", () => {
    expect(shown({ view: "play" }).text).not.toContain("fps");
    const { html, text } = shown({ view: "play" }, { fps: 48 });
    expect(text).toContain("48");
    expect(html).toMatch(/<p class="\w*fps\w*" data-band="warn">/);
  });

  it("shows both sides' next starts to who only watches, and how to go on", () => {
    const { html, text } = shown({ view: "watch" });
    expect(html.match(/next start in/g)).toHaveLength(2);
    expect(text).toContain("Next player");
  });

  it("has the ring of the work in the crosshair's place", () => {
    const { html, text } = shown({ view: "act" });
    expect(html).toContain('role="progressbar"');
    expect(text).toContain("Keep holding");
    expect(html).not.toMatch(CROSSHAIR);
    expect(html).not.toContain('aria-label="Old City wall"');
  });

  it("keeps the crosshair and the signs in the world while nobody works at the dynamite", () => {
    const { html, text } = shown({ view: "look" });
    expect(text).toMatch(/Arm or defuse it Take the pliers/);
    expect(html).not.toContain('role="progressbar"');
    expect(html).toMatch(CROSSHAIR);
    expect(html).toContain('aria-label="Old City wall"');
  });

  it("names the fireteam, says that it is private, and what a mate comes back as", () => {
    const full = shown({ view: "play", friends: "5" });
    expect(full.text).toContain("Fireteam Able");
    for (const label of ["Private", "Medic from the next start on", "Can&#x27;t be hurt for a moment"])
      expect(full.html, label).toContain(`aria-label="${label}"`);
    expect(shown({ view: "play" }).html).not.toContain('aria-label="Private"');
    expect(shown({ view: "play", friends: "0" }).text).not.toContain("Fireteam");
  });

  it("fits long names of who died into the line, in smaller letters", () => {
    const { html } = shown({ view: "news", long: "1" });
    const kills = html.match(/<ol[^>]*aria-label="Kills".*?<\/ol>/s)![0];
    const names = [
      ...kills.matchAll(/<b[^>]*data-fits="true"[^>]*style="font-size:([\d.]+)px;max-inline-size:(\d+)px"/g),
    ];
    expect(names).toHaveLength(6);
    expect(Math.min(...names.map(([, size]) => Number(size)))).toBeLessThan(17);
  });

  it("leaves the wounded what they need, and asks for a held key where lives are counted", () => {
    const { text, html } = shown({ view: "wounded" });
    expect(text).toMatch(/Weber\s+shot you\s+Wait for Kowalski 12 m V 2 1 Call Space Give up, back in\s+0:12/);
    expect(html).not.toContain('aria-label="Weapon"');
    expect(shown({ view: "ask", is: "lives" }).text).toMatch(/Hold Space Give up.*2 lives left/);
    expect(shown({ view: "ask", is: "last" }).text).toContain("Your last life. Only a medic brings you back.");
  });

  it("asks with F1 and F2 until one has answered", () => {
    expect(shown({ view: "ask", is: "vote" }).text).toMatch(/F1 Yes 3 F2 No 1/);
    const voted = shown({ view: "ask", is: "voted" });
    expect(voted.text).not.toContain("F1");
    expect(voted.html).toMatch(/data-said="true">Yes <b>4<\/b>/);
    expect(shown({ view: "ask", is: "took" }).text).not.toContain("F1");
  });

  it("draws every moment and state of the preview, with long names and a full fireteam too", () => {
    for (const view of ["play", "walk", "far", "look", "act", "wounded", "news", "watch"])
      expect(shown({ view, long: "1", friends: "5" }).text.length, view).toBeGreaterThan(40);
    for (const is of ["scope", "glasses"]) expect(shown({ view: "sight", is }).html, is).toContain("fill-rule");
    expect(shown({ view: "sight", is: "mortar" }).html).toContain("Where the mortar points");
  });

  it("sizes its drawings by style: the theme draws an svg as high as the text, whatever its attributes say", () => {
    const moments = [
      { view: "play" },
      { view: "act" },
      { view: "sight", is: "scope" },
      { view: "sight", is: "glasses" },
    ];
    const drawings = moments.flatMap((moment) => shown(moment).html.match(/<svg[^>]*>/g) ?? []);
    expect(drawings.length).toBeGreaterThan(40);
    // The health's ring has its size from its own styles.
    expect(drawings.filter((svg) => !/style="width:/.test(svg) && !/ring/.test(svg))).toEqual([]);
    expect(css("Fireteam")).toMatch(/\.ring \{[^}]*inline-size: 60px;\s*block-size: 60px/);
  });

  it("hides under a menu that covers the game", () => {
    expect(shown({ view: "play" }, { covered: true }).html).toMatch(/^<div[^>]* hidden=""/);
  });
});

describe("the HUD's styles", () => {
  it("has one brass look, which is told once", () => {
    expect(css("EtHud")).toMatch(/--accent: #f0b441/);
    for (const name of ["Bar", "Corners", "Fireteam", "../Key", "Lines", "Middle", "Sights", "Skills", "Top", "Who"])
      expect(css(name), name).not.toMatch(/--accent:|#f0b441/);
  });

  it("ends the chat before what is under the crosshair, on a small picture too", () => {
    expect(css("Lines")).toMatch(/\.talk \{[^}]*max-inline-size: min\(560px, var\(--wide\) \/ 2 - 110px\)/);
    expect(shown({ view: "play" }).html).toMatch(/^<div[^>]*style="--k:1;--wide:1440px;--high:900px"/);
  });

  it("gives every line under the time a strip that shows it on snow", () => {
    for (const line of ["near", "banner", "papers"])
      expect(css("Top"), line).toMatch(new RegExp(`\\.${line} \\{[^}]*background: linear-gradient`));
  });

  it("lets the game have the mouse", () => {
    expect(css("EtHud")).toMatch(/\.hud \{[^}]*pointer-events: none/);
  });

  it("keeps a grenade's sign still for who wants no motion", () => {
    expect(css("Corners")).toMatch(/prefers-reduced-motion: reduce[\s\S]*animation: none/);
  });
});
