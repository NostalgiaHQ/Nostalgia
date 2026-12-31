import type { WebMod } from "@nostalgia/protocol";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { defaultSetup } from "@/lib/game/setup/setup";
import { EffectsSettings } from "./GraphicsSettings";

const offered = (mod: WebMod) => {
  const html = renderToStaticMarkup(
    createElement(EffectsSettings, { mod, setup: defaultSetup("Ace"), onChange: () => {} }),
  );
  const all = [
    "Muzzle-flash lighting",
    "Player shadows",
    "One model per team",
    "Bullet impact sparks and dust",
    "Rubble from bullet impacts",
    "Gun smoke",
    "Rain and snow",
    "Blood",
    "Bullet holes and blood",
    "Bodies stay",
  ];
  return all.filter((label) => html.includes(`aria-label="${label}"`));
};

describe("the effects a player can turn off", () => {
  it("are all of them in Counter-Strike", () => {
    expect(offered("cstrike")).toHaveLength(9);
    expect(offered("cstrike")).not.toContain("Rubble from bullet impacts");
  });

  it("are the engine's own alone in Half-Life", () => {
    expect(offered("valve")).toEqual(["Muzzle-flash lighting", "Bullet holes and blood"]);
  });

  it("are the ones Day of Defeat's client has too", () => {
    expect(offered("dod")).toEqual([
      "Muzzle-flash lighting",
      "Rubble from bullet impacts",
      "Rain and snow",
      "Bullet holes and blood",
      "Bodies stay",
    ]);
  });
});
