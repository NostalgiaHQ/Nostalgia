import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { REACHES } from "@/lib/game/dod/radar";
import { FRONT_SAMPLE_NAMES, FRONT_SAMPLE_POINTS, FRONT_SAMPLE_VIEW } from "@/lib/game/dod/radarSample";
import { initialFront } from "@/lib/game/dod/state";
import { Store } from "@/lib/game/match/store";
import type { RadarStyle } from "@/lib/game/setup/radarStyle";
import type { Sheet } from "./FrontMap";
import { FrontRadar } from "./FrontRadar";

vi.mock("./Front.module.scss", () => ({ default: new Proxy({}, { get: (_, name) => String(name) }) }));

const OURS: Sheet = { src: "/maps/dod_anzio.field.jpg", placement: { x: 0, y: 0, zoom: 1, rotated: false } };

function drawn(look: RadarStyle, sheet: Sheet | undefined): string {
  const points = FRONT_SAMPLE_POINTS.map((point) => (point.id === 3 ? { ...point, visible: false } : point));
  const link = {
    map: () => FRONT_SAMPLE_VIEW,
    front: new Store({ ...initialFront(), points }),
    names: () => FRONT_SAMPLE_NAMES,
  };
  return renderToStaticMarkup(createElement(FrontRadar, { link, sheet, look, reach: REACHES[0] }));
}

describe("Day of Defeat's radar", () => {
  it("is round with a compass ring and north, or square without them, at the player's size", () => {
    const round = drawn({ size: "medium", shape: "round" }, OURS);
    expect(round).toMatch(/class="radar" data-shape="round" data-size="medium" data-paper="" style="--share:0.8"/);
    expect(round).toContain("radarRing");
    expect(round).toContain(">N</span>");
    const square = drawn({ size: "large", shape: "rectangular" }, OURS);
    expect(square).toContain('style="--share:1"');
    expect(square).not.toMatch(/radarRing|>N</);
  });

  it("signs every point the map shows, with its name and a tip, in its owner's colour", () => {
    const html = drawn({ size: "medium", shape: "round" }, OURS);
    expect(html.match(/class="tip"/g)).toHaveLength(4);
    expect(html).toContain("<b>Plaza</b>");
    expect(html).not.toContain("Hill");
    expect(html.match(/mapPoint allies/g)).toHaveLength(2);
    expect(html.match(/data-busy/g)).toHaveLength(1);
  });

  it("is plain glass for a map without a picture, and keeps its paper for ours alone", () => {
    const look: RadarStyle = { size: "medium", shape: "round" };
    expect(drawn(look, undefined)).not.toMatch(/<img|data-paper/);
    const game = drawn(look, { src: "blob:overview" });
    expect(game).toContain('src="blob:overview"');
    expect(game).not.toContain("data-paper");
  });
});
