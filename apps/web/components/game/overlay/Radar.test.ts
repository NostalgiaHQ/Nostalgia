import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { radarSample, SAMPLE_MAP, SAMPLE_ME, SAMPLE_VIEW } from "@/lib/game/match/radarSample";
import { MatchStore } from "@/lib/game/match/store";
import type { RadarStyle } from "@/lib/game/setup/radarStyle";
import { radarOf } from "../mapArt";
import { Radar } from "./Radar";

vi.mock("./Overlay.module.scss", () => ({ default: new Proxy({}, { get: (_, name) => String(name) }) }));

function drawn(look: RadarStyle, pictures?: string): string {
  const store = new MatchStore();
  store.update(() => radarSample());
  const view = { read: () => SAMPLE_VIEW };
  const picture = radarOf(SAMPLE_MAP, pictures);
  return renderToStaticMarkup(createElement(Radar, { store, me: SAMPLE_ME, view, picture, map: SAMPLE_MAP, look }));
}

describe("the radar's shapes", () => {
  it("has a compass ring and north on a round radar, over a map's picture too", () => {
    const html = drawn({ size: "medium", shape: "round" }, "/maps");
    expect(html).toMatch(/<div class="radar" data-shape="round" data-size="medium"/);
    expect(html).toContain("radarMap");
    expect(html).toContain("radarRing");
    expect(html).toContain(">N</span>");
  });

  it("stays as it was when rectangular: no ring, and north only without a picture", () => {
    const withPicture = drawn({ size: "large", shape: "rectangular" }, "/maps");
    expect(withPicture).not.toContain("radarRing");
    expect(withPicture).not.toContain(">N</span>");
    const grid = drawn({ size: "large", shape: "rectangular" });
    expect(grid).not.toContain("radarRing");
    expect(grid).toContain(">N</span>");
  });
});
